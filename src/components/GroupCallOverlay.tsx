import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  Eraser,
  Hand,
  MessageSquarePlus,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MousePointerClick,
  PenTool,
  PhoneOff,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import type { GroupCallRecord, WorkspaceMember } from '../lib/enterpriseLogic';

type CoScreenTool = 'pointer' | 'pen' | 'note';

interface DrawStroke {
  id: string;
  color: string;
  points: { x: number; y: number }[];
}

interface StickyPin {
  id: string;
  x: number;
  y: number;
  text: string;
  author: string;
}

const PEN_COLORS = ['#38BDF8', '#34D399', '#FBBF24', '#F87171'];

interface GroupCallOverlayProps {
  call: GroupCallRecord | null;
  members: WorkspaceMember[];
  currentUserName?: string;
  initialScreenShare?: boolean;
  initialCoScreen?: boolean;
  remoteCoControlGranted?: boolean;
  remoteStrokesJson?: string;
  remotePinsJson?: string;
  isInitiator?: boolean;
  onSyncCoScreen?: (patch: {
    coControlGranted?: boolean;
    strokesJson?: string;
    pinsJson?: string;
  }) => void;
  onToggleScreenShare?: (sharing: boolean) => void;
  onEndCall: () => void;
  onEndCallForAll?: () => void;
}

export function GroupCallOverlay({
  call,
  members,
  currentUserName = 'You',
  initialScreenShare = false,
  initialCoScreen = false,
  remoteCoControlGranted,
  remoteStrokesJson,
  remotePinsJson,
  isInitiator = false,
  onSyncCoScreen,
  onToggleScreenShare,
  onEndCall,
  onEndCallForAll,
}: GroupCallOverlayProps) {
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [screenNotice, setScreenNotice] = useState<string | null>(null);
  const [coScreenOpen, setCoScreenOpen] = useState(initialCoScreen);
  const [activeTool, setActiveTool] = useState<CoScreenTool>('pen');
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [coControlGranted, setCoControlGranted] = useState(false);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<DrawStroke | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [pins, setPins] = useState<StickyPin[]>([]);
  const [pendingPinPos, setPendingPinPos] = useState<{ x: number; y: number } | null>(null);
  const [pendingPinText, setPendingPinText] = useState('');

  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const manuallyHidCoScreenRef = useRef(false);

  const stopScreenShare = (notify = false) => {
    const stream = screenStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      if (notify && onToggleScreenShare) onToggleScreenShare(false);
    }
    setScreenStream(null);
  };

  const startScreenShare = async () => {
    setScreenNotice(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setCoScreenOpen(true);
      setScreenNotice(
        'Screen sharing is unavailable in this browser — opened the live Co-Screen board instead.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      manuallyHidCoScreenRef.current = false;
      setCoScreenOpen(true);
      if (onToggleScreenShare) onToggleScreenShare(true);
      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener('ended', () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          if (onToggleScreenShare) onToggleScreenShare(false);
        });
      }
    } catch {
      setCoScreenOpen(true);
      setScreenNotice(
        'Screen capture was cancelled or blocked. You can still draw and collaborate on the Co-Screen board.',
      );
    }
  };

  useEffect(() => {
    manuallyHidCoScreenRef.current = false;
    setCoScreenOpen(
      initialCoScreen ||
        initialScreenShare ||
        Boolean(remoteCoControlGranted) ||
        Boolean(remoteStrokesJson && remoteStrokesJson !== '[]') ||
        Boolean(remotePinsJson && remotePinsJson !== '[]'),
    );
    setMuted(false);
    setVideoOff(call?.callType !== 'VIDEO');
    setScreenNotice(null);
    setCoControlGranted(Boolean(remoteCoControlGranted));
    try {
      const parsedStrokes = remoteStrokesJson ? (JSON.parse(remoteStrokesJson) as DrawStroke[]) : [];
      setStrokes(Array.isArray(parsedStrokes) ? parsedStrokes : []);
    } catch {
      setStrokes([]);
    }
    try {
      const parsedPins = remotePinsJson ? (JSON.parse(remotePinsJson) as StickyPin[]) : [];
      setPins(Array.isArray(parsedPins) ? parsedPins : []);
    } catch {
      setPins([]);
    }
    if (call && initialScreenShare) {
      void startScreenShare();
    }
    return () => {
      stopScreenShare(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.id]);

  useEffect(() => {
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStream;
      if (screenStream) {
        void screenVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [screenStream, coScreenOpen]);

  // Apply live remote Co-Screen updates (strokes, pinned notes, co-control)
  useEffect(() => {
    if (typeof remoteCoControlGranted === 'boolean') {
      setCoControlGranted(remoteCoControlGranted);
      if (remoteCoControlGranted && !manuallyHidCoScreenRef.current) {
        setCoScreenOpen(true);
      }
    }
  }, [remoteCoControlGranted]);

  useEffect(() => {
    if (!remoteStrokesJson) return;
    try {
      const parsed = JSON.parse(remoteStrokesJson) as DrawStroke[];
      if (Array.isArray(parsed)) {
        setStrokes(parsed);
        if (parsed.length > 0 && !manuallyHidCoScreenRef.current) {
          setCoScreenOpen(true);
        }
      }
    } catch {
      // Ignore malformed remote JSON
    }
  }, [remoteStrokesJson]);

  useEffect(() => {
    if (!remotePinsJson) return;
    try {
      const parsed = JSON.parse(remotePinsJson) as StickyPin[];
      if (Array.isArray(parsed)) {
        setPins(parsed);
        if (parsed.length > 0 && !manuallyHidCoScreenRef.current) {
          setCoScreenOpen(true);
        }
      }
    } catch {
      // Ignore malformed remote JSON
    }
  }, [remotePinsJson]);

  if (!call) return null;

  const participantList = call.participantUids.map((uid) => {
    const found = members.find((m) => m.uid === uid);
    return {
      uid,
      name: found?.displayName || uid,
      role: found?.role || 'member',
    };
  });

  const getRelPoint = (e: MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const handleStageMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (!coScreenOpen) return;
    const pt = getRelPoint(e);
    if (!pt) return;
    if (activeTool === 'pen') {
      setActiveStroke({
        id: `str_${Date.now()}`,
        color: penColor,
        points: [pt],
      });
    } else if (activeTool === 'note') {
      setPendingPinPos(pt);
      setPendingPinText('');
    } else if (activeTool === 'pointer') {
      setPointerPos(pt);
    }
  };

  const handleStageMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!coScreenOpen) return;
    const pt = getRelPoint(e);
    if (!pt) return;
    if (activeTool === 'pointer') {
      setPointerPos(pt);
    } else if (activeTool === 'pen' && activeStroke) {
      setActiveStroke((prev) =>
        prev ? { ...prev, points: [...prev.points, pt] } : null,
      );
    }
  };

  const handleStageMouseUp = () => {
    if (activeStroke && activeStroke.points.length > 0) {
      const nextStrokes = [...strokes, activeStroke].slice(-60);
      setStrokes(nextStrokes);
      if (onSyncCoScreen) {
        onSyncCoScreen({ strokesJson: JSON.stringify(nextStrokes) });
      }
    }
    setActiveStroke(null);
  };

  const handleSavePin = () => {
    if (!pendingPinPos || !pendingPinText.trim()) {
      setPendingPinPos(null);
      return;
    }
    const nextPins: StickyPin[] = [
      ...pins,
      {
        id: `pin_${Date.now()}`,
        x: pendingPinPos.x,
        y: pendingPinPos.y,
        text: pendingPinText.trim(),
        author: currentUserName,
      },
    ].slice(-40);
    setPins(nextPins);
    if (onSyncCoScreen) {
      onSyncCoScreen({ pinsJson: JSON.stringify(nextPins) });
    }
    setPendingPinPos(null);
    setPendingPinText('');
  };

  const handleLeave = () => {
    stopScreenShare(false);
    onEndCall();
  };

  const toPolyline = (points: { x: number; y: number }[]) =>
    points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Group Voice, Video & Co-Screen Call"
      className="fixed inset-0 z-[70] bg-slate-950/92 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl p-4 sm:p-6 text-white space-y-4 shadow-2xl max-h-[96vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold flex items-center gap-2 truncate">
              <Users className="w-4 h-4 text-[#60A5FA] shrink-0" />
              <span className="truncate">{call.title}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {screenStream
                ? 'Screen preview active · Co-Screen notes & drawings sync live'
                : coScreenOpen
                ? 'Co-Screen Collaboration Board · Synced live'
                : call.callType === 'VIDEO'
                ? 'Group Video Call'
                : 'Group Voice Call'}{' '}
              · <span className="tabular-nums">{participantList.length}</span> participants
              {coControlGranted ? ' · Remote Co-Control Granted' : ''}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-300 tabular-nums shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            LIVE · Team notified
          </span>
        </div>

        {screenNotice && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
            <span>{screenNotice}</span>
            <button
              type="button"
              onClick={() => setScreenNotice(null)}
              aria-label="Dismiss notice"
              className="p-0.5 text-amber-200 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Stage: Co-Screen / Shared Screen OR Participant Grid */}
        {coScreenOpen ? (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5">
            {/* Co-Screen Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/80 border border-slate-700 rounded-2xl px-3 py-2 shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTool('pointer')}
                  aria-label="Laser pointer tool"
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTool === 'pointer'
                      ? 'bg-[#0E4DA4] text-white'
                      : 'bg-slate-700/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  Pointer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool('pen')}
                  aria-label="Pen annotation tool"
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTool === 'pen'
                      ? 'bg-[#0E4DA4] text-white'
                      : 'bg-slate-700/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  Draw
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool('note')}
                  aria-label="Pin comment tool"
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTool === 'note'
                      ? 'bg-[#0E4DA4] text-white'
                      : 'bg-slate-700/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Pin Note
                </button>

                {activeTool === 'pen' && (
                  <div className="flex items-center gap-1 pl-1.5 border-l border-slate-600">
                    {PEN_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Ink color ${color}`}
                        onClick={() => setPenColor(color)}
                        className={`w-5 h-5 rounded-full cursor-pointer border-2 ${
                          penColor === color ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !coControlGranted;
                    setCoControlGranted(next);
                    if (onSyncCoScreen) onSyncCoScreen({ coControlGranted: next });
                  }}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    coControlGranted
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-slate-700/70 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                  {coControlGranted ? 'Co-Control On' : 'Grant Co-Control'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStrokes([]);
                    setPins([]);
                    if (onSyncCoScreen) {
                      onSyncCoScreen({ strokesJson: '[]', pinsJson: '[]' });
                    }
                  }}
                  aria-label="Clear annotations"
                  className="h-8 px-2.5 rounded-lg bg-slate-700/70 text-slate-200 hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>

            {/* Interactive Canvas Stage */}
            <div
              ref={stageRef}
              onMouseDown={handleStageMouseDown}
              onMouseMove={handleStageMouseMove}
              onMouseUp={handleStageMouseUp}
              onMouseLeave={handleStageMouseUp}
              className={`relative w-full h-[300px] sm:h-[360px] rounded-2xl border overflow-hidden select-none ${
                coControlGranted
                  ? 'border-emerald-400/60 bg-slate-950'
                  : 'border-slate-700 bg-slate-950'
              } ${
                activeTool === 'pen'
                  ? 'cursor-crosshair'
                  : activeTool === 'note'
                  ? 'cursor-cell'
                  : 'cursor-default'
              }`}
            >
              {screenStream ? (
                <video
                  ref={screenVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px]">
                  <Monitor className="w-9 h-9 text-[#60A5FA]/80 mb-2" />
                  <p className="text-sm font-semibold text-slate-200">
                    Shared Co-Screen Workspace
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mt-1">
                    Sketch directly here, point with the laser, or click &ldquo;Pin Note&rdquo; to leave feedback. Click &ldquo;Share Screen&rdquo; below to stream a live window underneath.
                  </p>
                </div>
              )}

              {/* SVG Freehand Overlay */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                {strokes.map((s) => (
                  <polyline
                    key={s.id}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="0.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(s.points)}
                  />
                ))}
                {activeStroke && (
                  <polyline
                    fill="none"
                    stroke={activeStroke.color}
                    strokeWidth="0.65"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(activeStroke.points)}
                  />
                )}
              </svg>

              {/* Live Pointer */}
              {activeTool === 'pointer' && pointerPos && (
                <div
                  className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center gap-1"
                  style={{ left: `${pointerPos.x}%`, top: `${pointerPos.y}%` }}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-rose-500 ring-4 ring-rose-500/30" />
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[10px] font-semibold text-white whitespace-nowrap">
                    {currentUserName}
                  </span>
                </div>
              )}

              {/* Pinned Notes */}
              {pins.map((pin) => (
                <div
                  key={pin.id}
                  className="absolute -translate-x-1/2 -translate-y-full max-w-[180px] rounded-xl bg-amber-300 text-slate-900 px-2.5 py-1.5 shadow-lg text-[11px] leading-snug"
                  style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                >
                  <p className="font-bold text-[10px] text-amber-900">{pin.author}</p>
                  <p>{pin.text}</p>
                </div>
              ))}

              {/* New Pin Input Popover */}
              {pendingPinPos && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute z-20 -translate-x-1/2 -translate-y-full w-52 rounded-xl bg-white text-slate-900 p-2 shadow-xl space-y-1.5"
                  style={{
                    left: `${Math.min(82, Math.max(18, pendingPinPos.x))}%`,
                    top: `${Math.min(90, Math.max(24, pendingPinPos.y))}%`,
                  }}
                >
                  <input
                    autoFocus
                    type="text"
                    value={pendingPinText}
                    onChange={(e) => setPendingPinText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSavePin();
                      if (e.key === 'Escape') setPendingPinPos(null);
                    }}
                    placeholder="Type callout note..."
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 text-xs text-slate-900"
                  />
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setPendingPinPos(null)}
                      className="h-7 px-2 rounded-md text-[11px] font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePin}
                      className="h-7 px-2.5 rounded-md bg-[#0E4DA4] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Pin
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Compact participant strip while co-screening */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
              {participantList.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center gap-2 rounded-xl bg-slate-800/80 border border-slate-700 px-2.5 py-1.5 shrink-0"
                >
                  <Avatar name={p.name} size="sm" online />
                  <span className="text-xs font-medium text-slate-200 max-w-[120px] truncate">
                    {p.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 overflow-y-auto">
            {participantList.map((p, idx) => (
              <div
                key={p.uid}
                className="rounded-2xl bg-slate-800/80 border border-slate-700 p-4 flex flex-col items-center justify-center gap-2 min-h-[140px]"
              >
                <Avatar name={p.name} size="lg" online />
                <div className="text-center">
                  <p className="text-sm font-semibold text-white truncate max-w-[160px]">{p.name}</p>
                  <p className="text-[11px] text-slate-400 capitalize">
                    {idx === 0 && muted ? 'Muted' : p.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              muted
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {muted ? 'Muted' : 'Mute'}
          </button>

          {call.callType === 'VIDEO' && (
            <button
              type="button"
              onClick={() => setVideoOff((v) => !v)}
              aria-label={videoOff ? 'Turn camera on' : 'Turn camera off'}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                videoOff
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              {videoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              {videoOff ? 'Camera Off' : 'Camera'}
            </button>
          )}

          <button
            type="button"
            onClick={() => (screenStream ? stopScreenShare(true) : void startScreenShare())}
            aria-label={screenStream ? 'Stop sharing screen' : 'Share screen'}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              screenStream
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {screenStream ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
            {screenStream ? 'Stop Share' : 'Share Screen'}
          </button>

          <button
            type="button"
            onClick={() =>
              setCoScreenOpen((v) => {
                manuallyHidCoScreenRef.current = v;
                return !v;
              })
            }
            aria-label={coScreenOpen ? 'Hide co-screen board' : 'Open co-screen board'}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              coScreenOpen
                ? 'bg-[#0E4DA4] text-white hover:bg-[#093575]'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            <PenTool className="w-4 h-4" />
            {coScreenOpen ? 'Hide Co-Screen' : 'Co-Screen'}
          </button>

          <button
            type="button"
            onClick={handleLeave}
            aria-label="Leave group call"
            className="min-h-[44px] px-5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 inline-flex items-center gap-2 cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            Leave
          </button>

          {isInitiator && onEndCallForAll && (
            <button
              type="button"
              onClick={() => {
                stopScreenShare(false);
                onEndCallForAll();
              }}
              aria-label="End call for everyone"
              className="min-h-[44px] px-4 rounded-xl bg-red-900/80 border border-red-500/40 text-red-100 text-xs font-semibold hover:bg-red-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              End for All
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
