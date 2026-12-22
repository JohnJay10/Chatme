import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  Captions,
  Check,
  Circle,
  Copy,
  Eraser,
  FileText,
  Hand,
  LayoutGrid,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  MousePointerClick,
  PenTool,
  PhoneOff,
  Pin,
  Settings,
  Smile,
  Square,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { MeetingLobbyView } from './MeetingLobbyView';
import { MeetingSidePanel, type MeetingSideTab } from './MeetingSidePanel';
import {
  buildMeetingJoinUrl,
  computeMeetingGridClass,
  createEmptyMeetingRoomState,
  formatMeetingCode,
  formatMeetingDuration,
  type GroupCallRecord,
  type MeetingRoomLiveState,
  type WorkspaceMember,
} from '../lib/enterpriseLogic';

type CoScreenTool = 'pointer' | 'pen' | 'note';
type MeetingLayout = 'gallery' | 'speaker';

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
const QUICK_REACTIONS = ['👍', '👏', '❤️', '🎉', '😂', '😮'];

interface GroupCallOverlayProps {
  call: GroupCallRecord | null;
  members: WorkspaceMember[];
  currentUid?: string;
  currentUserName?: string;
  meetingId?: string;
  meetingAgenda?: string;
  linkedMeetingNotes?: string;
  linkedMeetingActionItems?: string[];
  canPostNotesToChannel?: boolean;
  initialScreenShare?: boolean;
  initialCoScreen?: boolean;
  skipLobby?: boolean;
  remoteCoControlGranted?: boolean;
  remoteStrokesJson?: string;
  remotePinsJson?: string;
  roomState?: MeetingRoomLiveState;
  isInitiator?: boolean;
  onSyncCoScreen?: (patch: {
    coControlGranted?: boolean;
    strokesJson?: string;
    pinsJson?: string;
  }) => void;
  onToggleScreenShare?: (sharing: boolean) => void;
  onSendMeetingChat?: (body: string) => void;
  onToggleRaiseHand?: (raised: boolean) => void;
  onSendReaction?: (emoji: string) => void;
  onUpdateMeetingControls?: (patch: {
    locked?: boolean;
    waitingRoomEnabled?: boolean;
    muteAllSeq?: number;
    waitingAddUid?: string;
    admitUid?: string;
    admitAll?: boolean;
    removeUid?: string;
    coHostUid?: string;
    coHostGranted?: boolean;
    notes?: string;
    actionItems?: string[];
  }) => void;
  onSaveMeetingNotes?: (notes: string, actionItems: string[], postToChannel: boolean) => void;
  onEndCall: () => void;
  onEndCallForAll?: () => void;
}

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function GroupCallOverlay({
  call,
  members,
  currentUid = 'me',
  currentUserName = 'You',
  meetingId,
  meetingAgenda,
  linkedMeetingNotes,
  linkedMeetingActionItems,
  canPostNotesToChannel = false,
  initialScreenShare = false,
  initialCoScreen = false,
  skipLobby = false,
  remoteCoControlGranted,
  remoteStrokesJson,
  remotePinsJson,
  roomState,
  isInitiator = false,
  onSyncCoScreen,
  onToggleScreenShare,
  onSendMeetingChat,
  onToggleRaiseHand,
  onSendReaction,
  onUpdateMeetingControls,
  onSaveMeetingNotes,
  onEndCall,
  onEndCallForAll,
}: GroupCallOverlayProps) {
  const safeRoom = roomState || createEmptyMeetingRoomState();

  const [inLobby, setInLobby] = useState(!skipLobby);
  const [waitingForAdmission, setWaitingForAdmission] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [blurEnabled, setBlurEnabled] = useState(false);
  const [layout, setLayout] = useState<MeetingLayout>('gallery');
  const [pinnedUid, setPinnedUid] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<MeetingSideTab | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [reactionsMenuOpen, setReactionsMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Media streams & devices
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [screenNotice, setScreenNotice] = useState<string | null>(null);

  // Recording state (real MediaRecorder -> downloadable .webm)
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  // Live captions (real Web Speech API)
  const [captionsOn, setCaptionsOn] = useState(false);
  const [captionText, setCaptionText] = useState('');

  // Co-screen annotation state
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

  // Refs
  const rootRef = useRef<HTMLDivElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<SpeechRecLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const manuallyHidCoScreenRef = useRef(false);
  const lastMuteAllSeqRef = useRef(0);

  const isHostOrCoHost = isInitiator || safeRoom.coHostUids.includes(currentUid);
  const isRaisedHand = safeRoom.raisedHandUids.includes(currentUid);
  const codeSourceId = meetingId || call?.id || 'meeting';
  const meetingCode = useMemo(() => formatMeetingCode(codeSourceId), [codeSourceId]);
  const joinUrl = useMemo(() => buildMeetingJoinUrl(codeSourceId), [codeSourceId]);

  // Helper to stop tracks safely
  const stopLocalMedia = () => {
    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  };

  const stopScreenShare = (notify = false) => {
    const stream = screenStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      if (notify && onToggleScreenShare) onToggleScreenShare(false);
    }
    setScreenStream(null);
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    recorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const stopCaptions = () => {
    const rec = speechRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignore stop errors
      }
      speechRef.current = null;
    }
    setCaptionsOn(false);
  };

  const acquireLocalMedia = async (wantVideo: boolean, audioId?: string, videoId?: string) => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setMediaError('Camera and microphone preview are unavailable in this browser.');
      return;
    }
    try {
      stopLocalMedia();
      const constraints: MediaStreamConstraints = {
        audio: audioId ? { deviceId: { exact: audioId } } : true,
        video: wantVideo
          ? videoId
            ? { deviceId: { exact: videoId } }
            : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
          : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      setMediaError(null);
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
      stream.getVideoTracks().forEach((t) => {
        t.enabled = !videoOff;
      });
      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const list = await navigator.mediaDevices.enumerateDevices();
        setAudioDevices(list.filter((d) => d.kind === 'audioinput'));
        setVideoDevices(list.filter((d) => d.kind === 'videoinput'));
      }
    } catch {
      setMediaError('Camera or mic permission was blocked — you can still join and collaborate.');
    }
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

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const source = screenStreamRef.current || localStreamRef.current;
    if (!source || typeof MediaRecorder === 'undefined') {
      setScreenNotice('Start your camera, mic, or screen share to record this meeting.');
      return;
    }
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const rec = mimeType ? new MediaRecorder(source, { mimeType }) : new MediaRecorder(source);
      recordedChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `chatme-meeting-${meetingCode}.webm`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          setScreenNotice('Recording downloaded as a .webm video file.');
        }
      };
      rec.start(1000);
      recorderRef.current = rec;
      setIsRecording(true);
      setRecordSeconds(0);
    } catch {
      setScreenNotice('Recording is not supported in this browser.');
    }
  };

  const toggleCaptions = () => {
    if (captionsOn) {
      stopCaptions();
      return;
    }
    const SpeechCtor = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecLike;
        webkitSpeechRecognition?: new () => SpeechRecLike;
      }
    ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecLike;
        }
      ).webkitSpeechRecognition;

    if (!SpeechCtor) {
      setScreenNotice('Live captions are not supported in this browser (try Chrome or Edge).');
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onresult = (ev) => {
        const lastIdx = ev.results.length - 1;
        if (lastIdx >= 0) {
          const txt = ev.results[lastIdx][0]?.transcript || '';
          setCaptionText(txt);
        }
      };
      rec.onerror = () => {
        setScreenNotice('Live captions paused due to microphone permissions.');
        setCaptionsOn(false);
      };
      rec.onend = () => {
        if (speechRef.current) {
          setCaptionsOn(false);
          speechRef.current = null;
        }
      };
      rec.start();
      speechRef.current = rec;
      setCaptionsOn(true);
      setCaptionText('Listening for speech...');
    } catch {
      setScreenNotice('Could not start live captions in this browser.');
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && rootRef.current) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setScreenNotice('Fullscreen mode is blocked by your browser.');
    }
  };

  // Call lifecycle reset
  useEffect(() => {
    if (!call) {
      stopLocalMedia();
      stopScreenShare(false);
      stopRecording();
      stopCaptions();
      return;
    }
    manuallyHidCoScreenRef.current = false;
    setInLobby(!skipLobby);
    setWaitingForAdmission(false);
    setMuted(false);
    const startWithVideo = call.callType === 'VIDEO';
    setVideoOff(!startWithVideo);
    setScreenNotice(null);
    setSideTab(null);
    setReactionsMenuOpen(false);
    setSettingsOpen(false);
    setPinnedUid(null);
    setCoControlGranted(Boolean(remoteCoControlGranted));
    setCoScreenOpen(
      initialCoScreen ||
        initialScreenShare ||
        Boolean(remoteCoControlGranted) ||
        Boolean(remoteStrokesJson && remoteStrokesJson !== '[]') ||
        Boolean(remotePinsJson && remotePinsJson !== '[]'),
    );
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
    lastMuteAllSeqRef.current = safeRoom.muteAllSeq;
    void acquireLocalMedia(startWithVideo);
    if (skipLobby && initialScreenShare) {
      void startScreenShare();
    }
    return () => {
      stopLocalMedia();
      stopScreenShare(false);
      stopRecording();
      stopCaptions();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.id]);

  // Apply mute/camera changes to real media tracks
  useEffect(() => {
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }, [muted]);

  useEffect(() => {
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !videoOff;
    });
  }, [videoOff]);

  // Live audio input level meter (real AudioContext analyser)
  useEffect(() => {
    if (!localStream || muted || typeof AudioContext === 'undefined') {
      setAudioLevel(0);
      return;
    }
    const audioTracks = localStream.getAudioTracks();
    if (audioTracks.length === 0) return;
    let rafId = 0;
    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(localStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length / 255;
        setAudioLevel(Math.min(1, avg * 2.6));
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setAudioLevel(0);
    }
    return () => {
      cancelAnimationFrame(rafId);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    };
  }, [localStream, muted]);

  // Attach local video element
  useEffect(() => {
    if (localVideoRef.current && !inLobby) {
      localVideoRef.current.srcObject = !videoOff ? localStream : null;
      if (localStream && !videoOff) {
        void localVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [localStream, videoOff, inLobby, layout, coScreenOpen, pinnedUid]);

  // Attach screen video element
  useEffect(() => {
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStream;
      if (screenStream) {
        void screenVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [screenStream, coScreenOpen]);

  // Elapsed meeting timer & recording timer
  useEffect(() => {
    if (!call || inLobby) return;
    const updateElapsed = () => {
      const startMs = Date.parse(call.startedAt);
      setElapsedSec(
        Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((Date.now() - startMs) / 1000)),
      );
    };
    updateElapsed();
    const timer = window.setInterval(updateElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [call, inLobby]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Keyboard shortcuts (M mute, V video, H hand) when not typing
  useEffect(() => {
    if (!call || inLobby) return;
    const onKey = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = ev.key.toLowerCase();
      if (k === 'm') setMuted((m) => !m);
      if (k === 'v') setVideoOff((v) => !v);
      if (k === 'h' && onToggleRaiseHand) onToggleRaiseHand(!isRaisedHand);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [call, inLobby, isRaisedHand, onToggleRaiseHand]);

  // Live remote Co-Screen updates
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

  // Host "Mute All" enforcement for non-host participants
  useEffect(() => {
    if (safeRoom.muteAllSeq > lastMuteAllSeqRef.current) {
      lastMuteAllSeqRef.current = safeRoom.muteAllSeq;
      if (!isHostOrCoHost) {
        setMuted(true);
        setScreenNotice('The host muted all participants.');
      }
    }
  }, [safeRoom.muteAllSeq, isHostOrCoHost]);

  // Waiting room admission / removal enforcement
  useEffect(() => {
    if (!call || isHostOrCoHost) return;
    if (waitingForAdmission && safeRoom.admittedUids.includes(currentUid)) {
      setWaitingForAdmission(false);
      setInLobby(false);
    }
    if (safeRoom.removedUids.includes(currentUid)) {
      stopLocalMedia();
      stopScreenShare(false);
      stopRecording();
      stopCaptions();
      onEndCall();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeRoom.admittedUids, safeRoom.removedUids, waitingForAdmission, isHostOrCoHost, currentUid]);

  // Track unread chat when chat drawer closed
  useEffect(() => {
    if (sideTab === 'chat') {
      setLastSeenChatCount(safeRoom.chat.length);
    }
  }, [sideTab, safeRoom.chat.length]);

  const unreadChatCount =
    sideTab === 'chat' ? 0 : Math.max(0, safeRoom.chat.length - lastSeenChatCount);

  if (!call) return null;

  const participantList = call.participantUids.map((uid) => {
    const found = members.find((m) => m.uid === uid);
    return {
      uid,
      name: found?.displayName || (uid === currentUid ? currentUserName : uid),
      role: found?.role || 'member',
    };
  });

  const requiresApproval =
    safeRoom.waitingRoomEnabled && !isHostOrCoHost && !safeRoom.admittedUids.includes(currentUid);

  const handleJoinFromLobby = () => {
    if (requiresApproval) {
      setWaitingForAdmission(true);
      onUpdateMeetingControls?.({ waitingAddUid: currentUid });
      return;
    }
    setInLobby(false);
    if (initialScreenShare) {
      void startScreenShare();
    }
  };

  if (inLobby) {
    return (
      <MeetingLobbyView
        title={call.title}
        agenda={meetingAgenda}
        meetingCode={meetingCode}
        joinUrl={joinUrl}
        currentUserName={currentUserName}
        participantCount={participantList.length}
        previewStream={localStream}
        mediaError={mediaError}
        muted={muted}
        videoOff={videoOff}
        blurEnabled={blurEnabled}
        audioLevel={audioLevel}
        audioDevices={audioDevices}
        videoDevices={videoDevices}
        selectedAudioId={selectedAudioId}
        selectedVideoId={selectedVideoId}
        isLocked={safeRoom.locked && !isHostOrCoHost}
        requiresApproval={requiresApproval}
        waitingForAdmission={waitingForAdmission}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleVideo={() => {
          const nextOff = !videoOff;
          setVideoOff(nextOff);
          if (!nextOff && (!localStreamRef.current || localStreamRef.current.getVideoTracks().length === 0)) {
            void acquireLocalMedia(true, selectedAudioId || undefined, selectedVideoId || undefined);
          }
        }}
        onToggleBlur={() => setBlurEnabled((b) => !b)}
        onSelectAudioDevice={(id) => {
          setSelectedAudioId(id);
          void acquireLocalMedia(!videoOff, id || undefined, selectedVideoId || undefined);
        }}
        onSelectVideoDevice={(id) => {
          setSelectedVideoId(id);
          void acquireLocalMedia(true, selectedAudioId || undefined, id || undefined);
        }}
        onJoinNow={handleJoinFromLobby}
        onCancel={() => {
          stopLocalMedia();
          onEndCall();
        }}
      />
    );
  }

  // Co-screen annotation handlers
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
      setActiveStroke({ id: `str_${Date.now()}`, color: penColor, points: [pt] });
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
      setActiveStroke((prev) => (prev ? { ...prev, points: [...prev.points, pt] } : null));
    }
  };

  const handleStageMouseUp = () => {
    if (activeStroke && activeStroke.points.length > 0) {
      const nextStrokes = [...strokes, activeStroke].slice(-60);
      setStrokes(nextStrokes);
      onSyncCoScreen?.({ strokesJson: JSON.stringify(nextStrokes) });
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
    onSyncCoScreen?.({ pinsJson: JSON.stringify(nextPins) });
    setPendingPinPos(null);
    setPendingPinText('');
  };

  const handleLeave = () => {
    stopLocalMedia();
    stopScreenShare(false);
    stopRecording();
    stopCaptions();
    onEndCall();
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setCopiedInvite(false);
    }
  };

  const toPolyline = (points: { x: number; y: number }[]) =>
    points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

  const hasLocalVideo = Boolean(
    localStream && localStream.getVideoTracks().some((t) => t.readyState === 'live') && !videoOff,
  );

  // Recent reactions (last 10 seconds)
  const visibleReactions = safeRoom.reactions
    .filter((r) => Date.now() - Date.parse(r.createdAt) < 10_000)
    .slice(-6);

  const focalParticipant =
    participantList.find((p) => p.uid === pinnedUid) ||
    participantList.find((p) => p.uid === call.initiatorUid) ||
    participantList[0];

  const renderTile = (p: { uid: string; name: string; role: string }, compact = false) => {
    const isMe = p.uid === currentUid;
    const isHost = p.uid === call.initiatorUid;
    const isCoHost = safeRoom.coHostUids.includes(p.uid);
    const handRaised = safeRoom.raisedHandUids.includes(p.uid);
    const isPinned = pinnedUid === p.uid;
    const speaking = isMe && !muted && audioLevel > 0.2;

    return (
      <div
        key={p.uid}
        className={`group relative rounded-2xl bg-[#131A26] overflow-hidden border transition-colors flex items-center justify-center ${
          compact ? 'w-[140px] h-[86px] shrink-0' : 'w-full h-full min-h-[180px]'
        } ${
          speaking
            ? 'border-blue-400 ring-2 ring-blue-500/30'
            : handRaised
            ? 'border-amber-400/70'
            : 'border-slate-800'
        }`}
      >
        {isMe && hasLocalVideo ? (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover scale-x-[-1] transition-[filter] duration-200 ${
              blurEnabled ? 'blur-[2px] brightness-95' : ''
            }`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-3">
            <Avatar name={p.name} size={compact ? 'sm' : 'lg'} online />
            {!compact && (
              <span className="text-xs text-slate-400 capitalize">
                {isMe && videoOff ? 'Camera off' : isHost ? 'Host' : isCoHost ? 'Co-host' : p.role}
              </span>
            )}
          </div>
        )}

        {/* Top right hand & pin controls */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {handRaised && (
            <span
              aria-label={`${p.name} raised hand`}
              className="h-7 w-7 rounded-full bg-amber-500 text-slate-950 inline-flex items-center justify-center shadow"
            >
              <Hand className="w-3.5 h-3.5" />
            </span>
          )}
          {!compact && (
            <button
              type="button"
              onClick={() => setPinnedUid(isPinned ? null : p.uid)}
              aria-label={isPinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
              className={`h-7 w-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity ${
                isPinned
                  ? 'bg-blue-600 text-white opacity-100'
                  : 'bg-black/60 text-white opacity-0 group-hover:opacity-100 focus:opacity-100'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Bottom label scrim */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-white truncate">
            {p.name}
            {isMe ? ' (You)' : ''}
          </span>
          {isMe && muted && (
            <MicOff className="w-3.5 h-3.5 text-red-400 shrink-0" aria-label="Muted" />
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Meeting Room"
      className="fixed inset-0 z-[70] bg-[#0B1018] text-white flex flex-col overflow-hidden"
    >
      {/* Top Studio Bar */}
      <header className="h-14 px-4 sm:px-5 border-b border-slate-800/80 flex items-center justify-between gap-3 shrink-0 bg-[#0B1018]">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
            {call.title}
          </h2>
          <span className="hidden md:inline text-slate-700" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <span>{meetingCode}</span>
            {copiedInvite ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono text-slate-300 tabular-nums whitespace-nowrap">
            {formatMeetingDuration(elapsedSec)}
          </span>
          {isRecording && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 tabular-nums whitespace-nowrap">
              <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500" />
              REC {formatMeetingDuration(recordSeconds)}
            </span>
          )}
          {safeRoom.locked && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-amber-300 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" />
              Locked
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLayout((l) => (l === 'gallery' ? 'speaker' : 'gallery'))}
            aria-label={layout === 'gallery' ? 'Switch to speaker view' : 'Switch to gallery view'}
            className="h-8 px-2.5 rounded-lg bg-[#131A26] hover:bg-[#1C2536] border border-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{layout === 'gallery' ? 'Speaker' : 'Gallery'}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="h-8 w-8 rounded-lg bg-[#131A26] hover:bg-[#1C2536] border border-slate-800 text-slate-200 inline-flex items-center justify-center cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Content Area + Optional Right Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Stage Column */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col p-3 sm:p-4 gap-3 relative overflow-hidden">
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

          {/* Stage View: Co-Screen / Screen Share OR Speaker OR Gallery */}
          {coScreenOpen ? (
            <div className="flex-1 min-h-0 flex flex-col gap-2.5">
              {/* Annotation Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131A26] border border-slate-800 rounded-xl px-3 py-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'pointer', label: 'Pointer', icon: MousePointerClick },
                      { id: 'pen', label: 'Draw', icon: PenTool },
                      { id: 'note', label: 'Pin Note', icon: MessageSquarePlus },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTool(id)}
                      className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        activeTool === id
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#1C2536] text-slate-200 hover:bg-[#253147]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  ))}

                  {activeTool === 'pen' && (
                    <div className="flex items-center gap-1 pl-1.5 border-l border-slate-700">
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
                      onSyncCoScreen?.({ coControlGranted: next });
                    }}
                    className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      coControlGranted
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-[#1C2536] text-slate-200 hover:bg-[#253147]'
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
                      onSyncCoScreen?.({ strokesJson: '[]', pinsJson: '[]' });
                    }}
                    className="h-8 px-2.5 rounded-lg bg-[#1C2536] text-slate-200 hover:bg-[#253147] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Shared Stage */}
              <div
                ref={stageRef}
                onMouseDown={handleStageMouseDown}
                onMouseMove={handleStageMouseMove}
                onMouseUp={handleStageMouseUp}
                onMouseLeave={handleStageMouseUp}
                className={`relative flex-1 min-h-[240px] rounded-2xl border overflow-hidden select-none bg-[#070A10] ${
                  coControlGranted ? 'border-emerald-400/60' : 'border-slate-800'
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
                    <Monitor className="w-9 h-9 text-blue-400/80 mb-2" />
                    <p className="text-sm font-semibold text-slate-200">
                      Shared Co-Screen Workspace
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mt-1">
                      Draw directly here, point with the laser, or click &ldquo;Pin Note&rdquo;. Click &ldquo;Share Screen&rdquo; below to stream a window or tab underneath.
                    </p>
                  </div>
                )}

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
                        className="h-7 px-2.5 rounded-md bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Pin
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Filmstrip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0">
                {participantList.map((p) => renderTile(p, true))}
              </div>
            </div>
          ) : layout === 'speaker' && focalParticipant ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3">
              <div className="flex-1 min-h-[260px]">{renderTile(focalParticipant, false)}</div>
              {participantList.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0">
                  {participantList
                    .filter((p) => p.uid !== focalParticipant.uid)
                    .map((p) => renderTile(p, true))}
                </div>
              )}
            </div>
          ) : (
            <div
              className={`flex-1 min-h-0 w-full grid gap-3 auto-rows-fr overflow-y-auto ${computeMeetingGridClass(
                participantList.length,
                'gallery',
              )}`}
            >
              {participantList.map((p) => renderTile(p, false))}
            </div>
          )}

          {/* Floating live reactions */}
          {visibleReactions.length > 0 && (
            <div
              className={`pointer-events-none absolute right-5 flex flex-col items-end gap-1.5 z-20 ${
                layout === 'speaker' || coScreenOpen ? 'bottom-28' : 'bottom-6'
              }`}
            >
              {visibleReactions.map((r) => (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/80 border border-white/15 px-3 py-1.5 text-xs text-white shadow-lg"
                >
                  <span className="text-base leading-none">{r.emoji}</span>
                  <span className="font-medium text-slate-100">{r.name}</span>
                </div>
              ))}
            </div>
          )}

          {/* Live captions strip */}
          {captionsOn && (
            <div
              aria-live="polite"
              className="rounded-xl bg-black/80 border border-slate-800 px-4 py-2 text-xs text-slate-100 text-center shrink-0 truncate"
            >
              {captionText || 'Listening...'}
            </div>
          )}
        </div>

        {/* Right Side Panel (People / Chat / Notes) */}
        {sideTab && (
          <MeetingSidePanel
            activeTab={sideTab}
            onChangeTab={setSideTab}
            onClose={() => setSideTab(null)}
            meetingTitle={call.title}
            meetingAgenda={meetingAgenda}
            meetingCode={meetingCode}
            joinUrl={joinUrl}
            currentUid={currentUid}
            hostUid={call.initiatorUid}
            isHostOrCoHost={isHostOrCoHost}
            participants={participantList}
            pinnedUid={pinnedUid}
            onPinUid={setPinnedUid}
            roomState={safeRoom}
            unreadChatCount={unreadChatCount}
            onSendChat={(body) => onSendMeetingChat?.(body)}
            onMuteAll={() => {
              const nextSeq = safeRoom.muteAllSeq + 1;
              lastMuteAllSeqRef.current = nextSeq;
              onUpdateMeetingControls?.({ muteAllSeq: nextSeq });
              setScreenNotice('All participants have been muted.');
            }}
            onToggleLock={() => onUpdateMeetingControls?.({ locked: !safeRoom.locked })}
            onToggleWaitingRoom={() =>
              onUpdateMeetingControls?.({ waitingRoomEnabled: !safeRoom.waitingRoomEnabled })
            }
            onAdmitUser={(uid) => onUpdateMeetingControls?.({ admitUid: uid })}
            onAdmitAll={() => onUpdateMeetingControls?.({ admitAll: true })}
            onRemoveUser={(uid) => onUpdateMeetingControls?.({ removeUid: uid })}
            onToggleCoHost={(uid) =>
              onUpdateMeetingControls?.({
                coHostUid: uid,
                coHostGranted: !safeRoom.coHostUids.includes(uid),
              })
            }
            onSaveNotes={(notes, actionItems, postToChannel) => {
              onUpdateMeetingControls?.({ notes, actionItems });
              onSaveMeetingNotes?.(notes, actionItems, postToChannel);
            }}
            canPostNotesToChannel={canPostNotesToChannel}
            linkedMeetingNotes={linkedMeetingNotes}
            linkedMeetingActionItems={linkedMeetingActionItems}
          />
        )}
      </div>

      {/* Bottom Meeting Control Bar */}
      <footer className="px-3 sm:px-5 py-3 border-t border-slate-800/80 bg-[#0B1018] flex items-center justify-between gap-2 shrink-0 relative">
        {/* Popovers: Settings & Reactions */}
        {settingsOpen && (
          <div className="absolute bottom-[70px] left-4 w-72 rounded-2xl bg-[#131A26] border border-slate-700 p-3.5 shadow-2xl space-y-3 z-30">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-white">Audio &amp; video settings</p>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Microphone</label>
              <select
                value={selectedAudioId}
                onChange={(e) => {
                  setSelectedAudioId(e.target.value);
                  void acquireLocalMedia(!videoOff, e.target.value || undefined, selectedVideoId || undefined);
                }}
                className="w-full h-8 px-2 rounded-lg bg-[#0B1018] border border-slate-700 text-xs text-slate-200"
              >
                {audioDevices.length === 0 ? (
                  <option value="">Default microphone</option>
                ) : (
                  audioDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Microphone ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Camera</label>
              <select
                value={selectedVideoId}
                onChange={(e) => {
                  setSelectedVideoId(e.target.value);
                  void acquireLocalMedia(true, selectedAudioId || undefined, e.target.value || undefined);
                }}
                className="w-full h-8 px-2 rounded-lg bg-[#0B1018] border border-slate-700 text-xs text-slate-200"
              >
                {videoDevices.length === 0 ? (
                  <option value="">Default camera</option>
                ) : (
                  videoDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Soft focus background</span>
              <input
                type="checkbox"
                checked={blurEnabled}
                onChange={(e) => setBlurEnabled(e.target.checked)}
                className="accent-blue-600"
              />
            </label>
          </div>
        )}

        {reactionsMenuOpen && (
          <div className="absolute bottom-[70px] left-1/2 -translate-x-1/2 rounded-full bg-[#131A26] border border-slate-700 px-3 py-1.5 shadow-2xl flex items-center gap-1.5 z-30">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSendReaction?.(emoji);
                  setReactionsMenuOpen(false);
                }}
                className="h-9 w-9 rounded-full hover:bg-slate-700 text-lg inline-flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Left: Core AV */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            title="Mute / Unmute (M)"
            className={`h-11 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              muted ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-[#1C2536] hover:bg-[#253147] text-white'
            }`}
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="hidden xl:inline">{muted ? 'Muted' : 'Mic'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextOff = !videoOff;
              setVideoOff(nextOff);
              if (!nextOff && (!localStreamRef.current || localStreamRef.current.getVideoTracks().length === 0)) {
                void acquireLocalMedia(true, selectedAudioId || undefined, selectedVideoId || undefined);
              }
            }}
            aria-label={videoOff ? 'Turn camera on' : 'Turn camera off'}
            title="Camera on / off (V)"
            className={`h-11 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              videoOff ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-[#1C2536] hover:bg-[#253147] text-white'
            }`}
          >
            {videoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
            <span className="hidden xl:inline">{videoOff ? 'Start video' : 'Video'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="Audio and video settings"
            className="hidden sm:inline-flex h-11 w-11 rounded-xl bg-[#131A26] hover:bg-[#1C2536] text-slate-300 hover:text-white items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Collaboration Tools */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => (screenStream ? stopScreenShare(true) : void startScreenShare())}
            aria-label={screenStream ? 'Stop sharing screen' : 'Share screen'}
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              screenStream ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            {screenStream ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
            <span className="hidden md:inline">{screenStream ? 'Stop share' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setCoScreenOpen((v) => {
                manuallyHidCoScreenRef.current = v;
                return !v;
              })
            }
            aria-label={coScreenOpen ? 'Hide whiteboard' : 'Open whiteboard'}
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              coScreenOpen ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <PenTool className="w-4 h-4" />
            <span className="hidden md:inline">Board</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRaiseHand?.(!isRaisedHand)}
            aria-label={isRaisedHand ? 'Lower hand' : 'Raise hand'}
            title="Raise hand (H)"
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isRaisedHand ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <Hand className="w-4 h-4" />
            <span className="hidden lg:inline">{isRaisedHand ? 'Lower' : 'Hand'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReactionsMenuOpen((v) => !v)}
            aria-label="Send reaction"
            className="h-11 px-3 rounded-xl bg-[#1C2536] hover:bg-[#253147] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Smile className="w-4 h-4" />
            <span className="hidden lg:inline">React</span>
          </button>

          <button
            type="button"
            onClick={toggleCaptions}
            aria-label={captionsOn ? 'Turn off captions' : 'Turn on live captions'}
            className={`hidden sm:inline-flex h-11 px-3 rounded-xl text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              captionsOn ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <Captions className="w-4 h-4" />
            <span className="hidden xl:inline">Captions</span>
          </button>

          <button
            type="button"
            onClick={toggleRecording}
            aria-label={isRecording ? 'Stop recording' : 'Record meeting'}
            className={`hidden sm:inline-flex h-11 px-3 rounded-xl text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isRecording ? 'bg-red-600/20 border border-red-500/40 text-red-300' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Circle className="w-3.5 h-3.5 text-red-400" />}
            <span className="hidden xl:inline">{isRecording ? 'Stop' : 'Record'}</span>
          </button>
        </div>

        {/* Right: Panels & Leave */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'people' ? null : 'people'))}
            aria-label="Toggle participants panel"
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              sideTab === 'people' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="hidden sm:inline tabular-nums">{participantList.length}</span>
            {isHostOrCoHost && safeRoom.waitingUids.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400" aria-label="Waiting guests" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'chat' ? null : 'chat'))}
            aria-label="Toggle meeting chat"
            className={`relative h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              sideTab === 'chat' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            {unreadChatCount > 0 && (
              <span className="text-[10px] font-bold text-blue-300 tabular-nums">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'notes' ? null : 'notes'))}
            aria-label="Toggle meeting notes"
            className={`hidden md:inline-flex h-11 px-3 rounded-xl text-xs font-semibold items-center gap-1.5 cursor-pointer ${
              sideTab === 'notes' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <FileText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleLeave}
            aria-label="Leave meeting"
            className="h-11 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PhoneOff className="w-4 h-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>

          {isInitiator && onEndCallForAll && (
            <button
              type="button"
              onClick={() => {
                stopLocalMedia();
                stopScreenShare(false);
                stopRecording();
                stopCaptions();
                onEndCallForAll();
              }}
              aria-label="End meeting for all"
              className="hidden lg:inline-flex h-11 px-3.5 rounded-xl bg-red-950 border border-red-500/40 text-red-100 hover:bg-red-900 text-xs font-semibold items-center cursor-pointer whitespace-nowrap"
            >
              End all
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
