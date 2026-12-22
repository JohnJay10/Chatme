import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  BarChart3,
  Captions,
  Check,
  Circle,
  Copy,
  Eraser,
  FileText,
  Hand,
  HelpCircle,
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
  PictureInPicture2,
  Pin,
  Radio,
  Settings,
  Shield,
  Smile,
  Sparkles,
  Square,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Wifi,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { MeetingLobbyView, VIRTUAL_BG_OPTIONS } from './MeetingLobbyView';
import { MeetingSidePanel, type MeetingRosterPerson, type MeetingSideTab } from './MeetingSidePanel';
import {
  buildMeetingJoinUrl,
  computeMeetingGridClass,
  createEmptyMeetingRoomState,
  formatMeetingCode,
  formatMeetingDuration,
  type BreakoutRoom,
  type GroupCallRecord,
  type MeetingRoomLiveState,
  type VirtualBackgroundId,
  type WorkspaceMember,
} from '../lib/enterpriseLogic';
import {
  GroupWebRtcEngine,
  type MeetingSignalEnvelope,
  type RemotePeerSnapshot,
  type TeamCallSignalType,
} from '../lib/groupWebrtc';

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
  activeParticipantUids?: string[];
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
  rtcConfig?: RTCConfiguration;
  incomingSignals?: MeetingSignalEnvelope[];
  onSendSignal?: (msg: { toUid: string; type: TeamCallSignalType; payload: string }) => Promise<void> | void;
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
    allowScreenShare?: boolean;
    allowChat?: boolean;
    spotlightUid?: string | null;
    muteAllSeq?: number;
    forceMuteUid?: string;
    forceMuteSeq?: number;
    askUnmuteUid?: string;
    askUnmuteSeq?: number;
    lowerAllHandsSeq?: number;
    waitingAddUid?: string;
    admitUid?: string;
    admitAll?: boolean;
    removeUid?: string;
    coHostUid?: string;
    coHostGranted?: boolean;
    notes?: string;
    actionItems?: string[];
  }) => void;
  onCreatePoll?: (question: string, options: string[]) => void;
  onVotePoll?: (pollId: string, optionId: string) => void;
  onClosePoll?: (pollId: string) => void;
  onAskQuestion?: (text: string) => void;
  onUpvoteQuestion?: (questionId: string) => void;
  onToggleQuestionAnswered?: (questionId: string, answered: boolean) => void;
  onUpdateBreakouts?: (rooms: BreakoutRoom[], open: boolean, broadcast?: string) => void;
  onInviteMember?: (memberUid: string) => void;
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

function StreamVideo({
  stream,
  muted = false,
  mirror = false,
  className = '',
  objectFit = 'cover',
}: {
  stream: MediaStream | null;
  muted?: boolean;
  mirror?: boolean;
  className?: string;
  objectFit?: 'cover' | 'contain';
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) {
      void el.play().catch(() => undefined);
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`w-full h-full ${objectFit === 'contain' ? 'object-contain' : 'object-cover'} ${
        mirror ? 'scale-x-[-1]' : ''
      } ${className}`}
    />
  );
}

function RemoteAudioPlayer({
  stream,
  muted,
  sinkId,
}: {
  stream: MediaStream | null;
  muted: boolean;
  sinkId: string;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    el.muted = muted;
    if (stream) {
      void el.play().catch(() => undefined);
    }
    if (sinkId && typeof (el as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> }).setSinkId === 'function') {
      void (el as HTMLMediaElement & { setSinkId: (id: string) => Promise<void> })
        .setSinkId(sinkId)
        .catch(() => undefined);
    }
  }, [stream, muted, sinkId]);

  return <audio ref={ref} autoPlay playsInline className="hidden" />;
}

export function GroupCallOverlay({
  call,
  members,
  activeParticipantUids,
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
  rtcConfig,
  incomingSignals = [],
  onSendSignal,
  onSyncCoScreen,
  onToggleScreenShare,
  onSendMeetingChat,
  onToggleRaiseHand,
  onSendReaction,
  onUpdateMeetingControls,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onAskQuestion,
  onUpvoteQuestion,
  onToggleQuestionAnswered,
  onUpdateBreakouts,
  onInviteMember,
  onSaveMeetingNotes,
  onEndCall,
  onEndCallForAll,
}: GroupCallOverlayProps) {
  const safeRoom = roomState || createEmptyMeetingRoomState();

  const [inLobby, setInLobby] = useState(!skipLobby);
  const [waitingForAdmission, setWaitingForAdmission] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [audioOnlyMode, setAudioOnlyMode] = useState(false);
  const [virtualBg, setVirtualBg] = useState<VirtualBackgroundId>('none');
  const [mirrorVideo, setMirrorVideo] = useState(true);
  const [layout, setLayout] = useState<MeetingLayout>('gallery');
  const [pinnedUid, setPinnedUid] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<MeetingSideTab | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [reactionsMenuOpen, setReactionsMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [currentBreakoutId, setCurrentBreakoutId] = useState<string | null>(null);
  const [askUnmutePrompt, setAskUnmutePrompt] = useState(false);

  // Media streams & devices
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [selectedOutputId, setSelectedOutputId] = useState('');
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [screenNotice, setScreenNotice] = useState<string | null>(null);
  const [remotePeers, setRemotePeers] = useState<Record<string, RemotePeerSnapshot>>({});

  // Recording state (real MediaRecorder -> downloadable .webm with mixed audio)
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const rtcEngineRef = useRef<GroupWebRtcEngine | null>(null);
  const sendSignalRef = useRef(onSendSignal);
  const processedSignalIdsRef = useRef<Set<string>>(new Set());
  const remotePeersRef = useRef<Record<string, RemotePeerSnapshot>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recAudioCtxRef = useRef<AudioContext | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<SpeechRecLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const manuallyHidCoScreenRef = useRef(false);
  const lastMuteAllSeqRef = useRef(0);
  const lastForceMuteSeqRef = useRef(0);
  const lastAskUnmuteSeqRef = useRef(0);

  sendSignalRef.current = onSendSignal;
  remotePeersRef.current = remotePeers;

  const isHostOrCoHost = isInitiator || safeRoom.coHostUids.includes(currentUid);
  const isRaisedHand = safeRoom.raisedHandUids.includes(currentUid);
  const codeSourceId = meetingId || call?.id || 'meeting';
  const meetingCode = useMemo(() => formatMeetingCode(codeSourceId), [codeSourceId]);
  const joinUrl = useMemo(() => buildMeetingJoinUrl(codeSourceId), [codeSourceId]);
  const activeBg = useMemo(
    () => VIRTUAL_BG_OPTIONS.find((b) => b.id === virtualBg) || VIRTUAL_BG_OPTIONS[0],
    [virtualBg],
  );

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
      rtcEngineRef.current?.setLocalScreenStream(null);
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
    if (recAudioCtxRef.current) {
      void recAudioCtxRef.current.close().catch(() => undefined);
      recAudioCtxRef.current = null;
    }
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

  const destroyRtc = () => {
    if (rtcEngineRef.current) {
      rtcEngineRef.current.destroy();
      rtcEngineRef.current = null;
    }
    setRemotePeers({});
    processedSignalIdsRef.current.clear();
  };

  const acquireLocalMedia = async (wantVideo: boolean, audioId?: string, videoId?: string) => {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setMediaError('Camera and microphone preview are unavailable in this browser.');
      return;
    }
    try {
      stopLocalMedia();
      const constraints: MediaStreamConstraints = {
        audio: audioId
          ? { deviceId: { exact: audioId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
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
      rtcEngineRef.current?.setLocalCameraStream(stream);
      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const list = await navigator.mediaDevices.enumerateDevices();
        setAudioDevices(list.filter((d) => d.kind === 'audioinput'));
        setVideoDevices(list.filter((d) => d.kind === 'videoinput'));
        setOutputDevices(list.filter((d) => d.kind === 'audiooutput'));
      }
    } catch {
      if (wantVideo) {
        // Fallback to audio-only when camera permission is missing/busy
        try {
          const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          });
          localStreamRef.current = audioOnlyStream;
          setLocalStream(audioOnlyStream);
          setVideoOff(true);
          rtcEngineRef.current?.setLocalCameraStream(audioOnlyStream);
          setMediaError('Camera unavailable — joined with microphone audio.');
          return;
        } catch {
          // Fall through
        }
      }
      setMediaError('Camera or mic permission was blocked — you can still join and collaborate.');
    }
  };

  const startScreenShare = async () => {
    setScreenNotice(null);
    if (!safeRoom.allowScreenShare && !isHostOrCoHost) {
      setScreenNotice('Screen sharing is currently restricted to hosts by meeting security.');
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setCoScreenOpen(true);
      setScreenNotice(
        'Screen sharing is unavailable in this browser — opened the live Co-Screen board instead.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 30 } },
        audio: true,
      });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      rtcEngineRef.current?.setLocalScreenStream(stream);
      manuallyHidCoScreenRef.current = false;
      setCoScreenOpen(true);
      if (onToggleScreenShare) onToggleScreenShare(true);
      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener('ended', () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          rtcEngineRef.current?.setLocalScreenStream(null);
          if (onToggleScreenShare) onToggleScreenShare(false);
        });
      }
    } catch {
      setCoScreenOpen(true);
      setScreenNotice(
        'Screen capture was cancelled or blocked. You can still draw on the Co-Screen board.',
      );
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const videoSource = screenStreamRef.current || localStreamRef.current;
    if (!videoSource || typeof MediaRecorder === 'undefined') {
      setScreenNotice('Start your camera, mic, or screen share to record this meeting.');
      return;
    }
    try {
      const mixedStream = new MediaStream();
      videoSource.getVideoTracks().forEach((t) => mixedStream.addTrack(t));

      // Mix local mic + remote peer audio into a single track for complete meeting recordings
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        recAudioCtxRef.current = ctx;
        const dest = ctx.createMediaStreamDestination();
        const addAudioFrom = (s: MediaStream | null) => {
          if (!s || s.getAudioTracks().length === 0) return;
          try {
            const src = ctx.createMediaStreamSource(s);
            src.connect(dest);
          } catch {
            // Ignore duplicate/unsupported audio source
          }
        };
        addAudioFrom(localStreamRef.current);
        addAudioFrom(screenStreamRef.current);
        Object.values(remotePeersRef.current).forEach((p) => {
          addAudioFrom(p.cameraStream);
          addAudioFrom(p.screenStream);
        });
        dest.stream.getAudioTracks().forEach((t) => mixedStream.addTrack(t));
      } else {
        videoSource.getAudioTracks().forEach((t) => mixedStream.addTrack(t));
      }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const rec = mimeType
        ? new MediaRecorder(mixedStream, { mimeType })
        : new MediaRecorder(mixedStream);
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
          setScreenNotice('Meeting recording downloaded (.webm).');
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
    const SpeechCtor =
      (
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
          setCaptionText(ev.results[lastIdx][0]?.transcript || '');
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

  const togglePictureInPicture = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      const videos = Array.from(rootRef.current?.querySelectorAll('video') || []);
      const activeVideo = videos.find((v) => v.readyState >= 2 && v.srcObject);
      if (activeVideo && typeof activeVideo.requestPictureInPicture === 'function') {
        await activeVideo.requestPictureInPicture();
      } else {
        setScreenNotice('Turn on a camera or screen share first to pop out Picture-in-Picture.');
      }
    } catch {
      setScreenNotice('Picture-in-Picture is not supported in this browser.');
    }
  };

  // Call lifecycle reset
  useEffect(() => {
    if (!call) {
      destroyRtc();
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
    setAudioOnlyMode(false);
    setScreenNotice(null);
    setSideTab(null);
    setReactionsMenuOpen(false);
    setSettingsOpen(false);
    setSecurityOpen(false);
    setInviteOpen(false);
    setPinnedUid(null);
    setCurrentBreakoutId(null);
    setAskUnmutePrompt(false);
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
    lastForceMuteSeqRef.current = safeRoom.forceMuteTargets[currentUid] || 0;
    lastAskUnmuteSeqRef.current = safeRoom.askUnmuteTargets[currentUid] || 0;
    void acquireLocalMedia(startWithVideo);
    if (skipLobby && initialScreenShare) {
      void startScreenShare();
    }
    return () => {
      destroyRtc();
      stopLocalMedia();
      stopScreenShare(false);
      stopRecording();
      stopCaptions();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.id]);

  // Initialize multi-party WebRTC engine once user enters the live room (out of lobby)
  useEffect(() => {
    if (!call || inLobby || !onSendSignal) return;
    const engine = new GroupWebRtcEngine({
      selfUid: currentUid,
      rtcConfig,
      sendSignal: (msg) => sendSignalRef.current?.(msg),
      onSnapshot: (snapshot) => setRemotePeers(snapshot),
    });
    rtcEngineRef.current = engine;
    if (localStreamRef.current) {
      engine.setLocalCameraStream(localStreamRef.current);
    }
    if (screenStreamRef.current) {
      engine.setLocalScreenStream(screenStreamRef.current);
    }
    engine.updateLocalMediaState({
      muted,
      videoOff,
      screenSharing: Boolean(screenStreamRef.current),
      breakoutRoomId: currentBreakoutId,
    });
    return () => {
      engine.destroy();
      if (rtcEngineRef.current === engine) {
        rtcEngineRef.current = null;
      }
      setRemotePeers({});
      processedSignalIdsRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call?.id, inLobby, currentUid, Boolean(onSendSignal)]);

  // Keep peer connections synced with active participants in the meeting
  useEffect(() => {
    if (!rtcEngineRef.current || inLobby || !call) return;
    const candidates = Array.from(
      new Set([...(activeParticipantUids || []), ...call.participantUids]),
    ).filter((uid) => uid && uid !== currentUid);
    rtcEngineRef.current.syncActivePeers(candidates);
  }, [activeParticipantUids, call, inLobby, currentUid]);

  // Feed incoming Firestore/local WebRTC signals into the engine
  useEffect(() => {
    const engine = rtcEngineRef.current;
    if (!engine || incomingSignals.length === 0) return;
    for (const sig of incomingSignals) {
      if (processedSignalIdsRef.current.has(sig.id)) continue;
      processedSignalIdsRef.current.add(sig.id);
      void engine.handleSignal(sig);
    }
  }, [incomingSignals]);

  // Apply mute/camera/breakout changes to real media tracks & broadcast media state
  useEffect(() => {
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
    rtcEngineRef.current?.updateLocalMediaState({
      muted,
      videoOff,
      screenSharing: Boolean(screenStreamRef.current),
      breakoutRoomId: currentBreakoutId,
    });
  }, [muted, videoOff, currentBreakoutId]);

  useEffect(() => {
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !videoOff;
    });
  }, [videoOff]);

  // Return to Main Room automatically when host closes breakout rooms
  useEffect(() => {
    if (!safeRoom.breakoutsOpen && currentBreakoutId) {
      setCurrentBreakoutId(null);
      setScreenNotice('Breakout rooms closed — returned to the Main Room.');
    }
  }, [safeRoom.breakoutsOpen, currentBreakoutId]);

  // Live audio input level meter (real AudioContext analyser)
  useEffect(() => {
    if (!localStream || muted || typeof AudioContext === 'undefined') {
      setAudioLevel(0);
      return;
    }
    if (localStream.getAudioTracks().length === 0) return;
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

  // Keyboard shortcuts (M mute, V video, H hand, C chat, P people, Esc popovers)
  useEffect(() => {
    if (!call || inLobby) return;
    const onKey = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (ev.key === 'Escape') {
        setSettingsOpen(false);
        setSecurityOpen(false);
        setReactionsMenuOpen(false);
        setInviteOpen(false);
        return;
      }
      const k = ev.key.toLowerCase();
      if (k === 'm') setMuted((m) => !m);
      if (k === 'v') setVideoOff((v) => !v);
      if (k === 'h' && onToggleRaiseHand) onToggleRaiseHand(!isRaisedHand);
      if (k === 'c') setSideTab((t) => (t === 'chat' ? null : 'chat'));
      if (k === 'p') setSideTab((t) => (t === 'people' ? null : 'people'));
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

  // Host "Mute All", individual mute, and ask-to-unmute enforcement
  useEffect(() => {
    if (safeRoom.muteAllSeq > lastMuteAllSeqRef.current) {
      lastMuteAllSeqRef.current = safeRoom.muteAllSeq;
      if (!isHostOrCoHost) {
        setMuted(true);
        setScreenNotice('The host muted all participants.');
      }
    }
  }, [safeRoom.muteAllSeq, isHostOrCoHost]);

  useEffect(() => {
    const seq = safeRoom.forceMuteTargets[currentUid] || 0;
    if (seq > lastForceMuteSeqRef.current) {
      lastForceMuteSeqRef.current = seq;
      setMuted(true);
      setScreenNotice('The host muted your microphone.');
    }
  }, [safeRoom.forceMuteTargets, currentUid]);

  useEffect(() => {
    const seq = safeRoom.askUnmuteTargets[currentUid] || 0;
    if (seq > lastAskUnmuteSeqRef.current) {
      lastAskUnmuteSeqRef.current = seq;
      if (muted) setAskUnmutePrompt(true);
    }
  }, [safeRoom.askUnmuteTargets, currentUid, muted]);

  // Waiting room admission / removal enforcement
  useEffect(() => {
    if (!call || isHostOrCoHost) return;
    if (waitingForAdmission && safeRoom.admittedUids.includes(currentUid)) {
      setWaitingForAdmission(false);
      setInLobby(false);
    }
    if (safeRoom.removedUids.includes(currentUid)) {
      destroyRtc();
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

  const participantList: MeetingRosterPerson[] = Array.from(
    new Set([...(activeParticipantUids || []), ...call.participantUids, currentUid]),
  ).map((uid) => {
    const found = members.find((m) => m.uid === uid);
    const peer = remotePeers[uid];
    const isMe = uid === currentUid;
    return {
      uid,
      name: found?.displayName || (isMe ? currentUserName : uid),
      role: found?.role || 'member',
      connected: isMe || peer?.connectionState === 'connected' || Boolean(activeParticipantUids?.includes(uid)),
      speaking: isMe ? !muted && audioLevel > 0.2 : Boolean(peer?.speaking),
      quality: isMe ? 'good' : peer?.quality || 'good',
      mediaState: isMe
        ? { muted, videoOff, screenSharing: Boolean(screenStream), breakoutRoomId: currentBreakoutId }
        : peer?.mediaState,
    };
  });

  // Active breakout filter: keep only participants in the same room (main = null)
  const visibleParticipants = safeRoom.breakoutsOpen
    ? participantList.filter((p) => {
        if (p.uid === currentUid) return true;
        const peerRoom = p.mediaState?.breakoutRoomId ?? null;
        return peerRoom === currentBreakoutId;
      })
    : participantList;

  const remotePresenter = !screenStream
    ? Object.values(remotePeers).find((p) => Boolean(p.screenStream))
    : undefined;

  const activeStageScreenStream = screenStream || remotePresenter?.screenStream || null;
  const activePresenterName = screenStream
    ? 'You'
    : remotePresenter
      ? participantList.find((p) => p.uid === remotePresenter.uid)?.name || 'Presenter'
      : '';

  const requiresApproval =
    safeRoom.waitingRoomEnabled && !isHostOrCoHost && !safeRoom.admittedUids.includes(currentUid);

  const handleJoinFromLobby = (audioOnly = false) => {
    if (requiresApproval) {
      setWaitingForAdmission(true);
      onUpdateMeetingControls?.({ waitingAddUid: currentUid });
      return;
    }
    if (audioOnly) {
      setVideoOff(true);
      setAudioOnlyMode(true);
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
        virtualBg={virtualBg}
        mirrorVideo={mirrorVideo}
        audioLevel={audioLevel}
        audioDevices={audioDevices}
        videoDevices={videoDevices}
        outputDevices={outputDevices}
        selectedAudioId={selectedAudioId}
        selectedVideoId={selectedVideoId}
        selectedOutputId={selectedOutputId}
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
        onSelectVirtualBg={setVirtualBg}
        onToggleMirror={() => setMirrorVideo((m) => !m)}
        onSelectAudioDevice={(id) => {
          setSelectedAudioId(id);
          void acquireLocalMedia(!videoOff, id || undefined, selectedVideoId || undefined);
        }}
        onSelectVideoDevice={(id) => {
          setSelectedVideoId(id);
          void acquireLocalMedia(true, selectedAudioId || undefined, id || undefined);
        }}
        onSelectOutputDevice={setSelectedOutputId}
        onJoinNow={() => handleJoinFromLobby(false)}
        onJoinAudioOnly={() => handleJoinFromLobby(true)}
        onCancel={() => {
          destroyRtc();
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
    destroyRtc();
    stopLocalMedia();
    stopScreenShare(false);
    stopRecording();
    stopCaptions();
    onEndCall();
  };

  const handleCopyInvite = async (fullDetails = false) => {
    const text = fullDetails
      ? `${call.title}\nJoin ChatMe Meet: ${joinUrl}\nMeeting code: ${meetingCode}`
      : joinUrl;
    try {
      await navigator.clipboard.writeText(text);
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

  // Speaker view priority: Local Pin -> Host Spotlight -> Remote Speaking -> Initiator -> First
  const activeSpeakerPerson = visibleParticipants.find((p) => p.speaking && p.uid !== currentUid);
  const focalParticipant =
    visibleParticipants.find((p) => p.uid === pinnedUid) ||
    visibleParticipants.find((p) => p.uid === safeRoom.spotlightUid) ||
    activeSpeakerPerson ||
    visibleParticipants.find((p) => p.uid === call.initiatorUid) ||
    visibleParticipants[0];

  const activeBreakoutObj = currentBreakoutId
    ? safeRoom.breakoutRooms.find((r) => r.id === currentBreakoutId)
    : undefined;

  const renderTile = (p: MeetingRosterPerson, compact = false) => {
    const isMe = p.uid === currentUid;
    const isHost = p.uid === call.initiatorUid;
    const isCoHost = safeRoom.coHostUids.includes(p.uid);
    const handRaised = safeRoom.raisedHandUids.includes(p.uid);
    const isPinned = pinnedUid === p.uid;
    const isSpotlight = safeRoom.spotlightUid === p.uid;
    const peer = !isMe ? remotePeers[p.uid] : undefined;
    const remoteHasLiveVideo = Boolean(
      !audioOnlyMode &&
        peer?.cameraStream &&
        !peer.mediaState.videoOff &&
        peer.cameraStream.getVideoTracks().some((t) => t.readyState === 'live'),
    );
    const showLocalVideo = isMe && hasLocalVideo && !audioOnlyMode;
    const isMutedTile = isMe ? muted : Boolean(peer?.mediaState.muted);

    return (
      <div
        key={p.uid}
        className={`group relative rounded-2xl bg-[#131A26] overflow-hidden border transition-all flex items-center justify-center ${
          compact ? 'w-[144px] h-[88px] shrink-0' : 'w-full h-full min-h-[180px]'
        } ${
          p.speaking
            ? 'border-emerald-400 ring-2 ring-emerald-500/35'
            : isSpotlight
              ? 'border-amber-400/80 ring-2 ring-amber-400/20'
              : handRaised
                ? 'border-amber-400/70'
                : 'border-slate-800'
        }`}
      >
        {showLocalVideo ? (
          <>
            <StreamVideo
              stream={localStream}
              muted
              mirror={mirrorVideo}
              className={`transition-[filter] duration-200 ${activeBg.videoFilterClass}`}
            />
            {activeBg.overlayClass && (
              <div className={`pointer-events-none absolute inset-0 ${activeBg.overlayClass}`} />
            )}
          </>
        ) : remoteHasLiveVideo && peer?.cameraStream ? (
          <StreamVideo stream={peer.cameraStream} muted />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-3">
            <div className={`rounded-full ${p.speaking ? 'ring-4 ring-emerald-400/40' : ''}`}>
              <Avatar name={p.name} size={compact ? 'sm' : 'lg'} online={p.connected !== false} />
            </div>
            {!compact && (
              <span className="text-xs text-slate-400 capitalize">
                {audioOnlyMode
                  ? 'Audio only'
                  : isMe && videoOff
                    ? 'Camera off'
                    : isHost
                      ? 'Host'
                      : isCoHost
                        ? 'Co-host'
                        : peer?.connectionState === 'connecting'
                          ? 'Connecting...'
                          : p.role}
              </span>
            )}
          </div>
        )}

        {/* Top right hand, spotlight & pin controls */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          {isSpotlight && (
            <span
              title="Spotlighted for everyone"
              className="h-6 px-2 rounded-full bg-amber-500/90 text-slate-950 text-[10px] font-bold inline-flex items-center gap-1 shadow"
            >
              <Sparkles className="w-3 h-3" />
              {!compact && 'Spotlight'}
            </span>
          )}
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
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {!isMe && peer && (
              <Wifi
                className={`w-3 h-3 shrink-0 ${
                  peer.quality === 'poor'
                    ? 'text-rose-400'
                    : peer.quality === 'fair'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                }`}
                aria-label={`Signal: ${peer.quality}`}
              />
            )}
            <span className="text-[11px] font-semibold text-white truncate">
              {p.name}
              {isMe ? ' (You)' : ''}
            </span>
          </div>
          {isMutedTile && <MicOff className="w-3.5 h-3.5 text-red-400 shrink-0" aria-label="Muted" />}
        </div>
      </div>
    );
  };

  const activePollCount = safeRoom.polls.filter((p) => !p.closed).length;
  const openQaCount = safeRoom.questions.filter((q) => !q.answered).length;
  const invitableMembers = members.filter(
    (m) => m.uid !== currentUid && !participantList.some((p) => p.uid === m.uid),
  );

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Meeting Room"
      className="fixed inset-0 z-[70] bg-[#0B1018] text-white flex flex-col overflow-hidden"
    >
      {/* Hidden remote audio players (one per peer, muted when in a different breakout room) */}
      {Object.values(remotePeers).map((peer) => {
        const peerRoom = peer.mediaState.breakoutRoomId ?? null;
        const mutedByBreakout = safeRoom.breakoutsOpen && peerRoom !== currentBreakoutId;
        return (
          <div key={`audio_${peer.uid}`} className="hidden">
            <RemoteAudioPlayer
              stream={peer.cameraStream}
              muted={mutedByBreakout}
              sinkId={selectedOutputId}
            />
            {peer.screenStream && (
              <RemoteAudioPlayer
                stream={peer.screenStream}
                muted={mutedByBreakout}
                sinkId={selectedOutputId}
              />
            )}
          </div>
        );
      })}

      {/* Top Studio Bar */}
      <header className="h-14 px-4 sm:px-5 border-b border-slate-800/80 flex items-center justify-between gap-3 shrink-0 bg-[#0B1018]">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
            {activeBreakoutObj ? `${call.title} · ${activeBreakoutObj.name}` : call.title}
          </h2>
          <span className="hidden md:inline text-slate-700" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => void handleCopyInvite(false)}
            className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap font-mono"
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
              <Circle className="w-2.5 h-2.5 fill-red-500 text-red-500 animate-pulse" />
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
          {currentBreakoutId && (
            <button
              type="button"
              onClick={() => setCurrentBreakoutId(null)}
              className="h-8 px-2.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Main Room
            </button>
          )}
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            aria-label="Invite people"
            className="h-8 px-2.5 rounded-lg bg-[#131A26] hover:bg-[#1C2536] border border-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Invite</span>
          </button>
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
            onClick={() => void togglePictureInPicture()}
            aria-label="Toggle Picture-in-Picture"
            title="Picture-in-Picture"
            className="hidden sm:inline-flex h-8 w-8 rounded-lg bg-[#131A26] hover:bg-[#1C2536] border border-slate-800 text-slate-200 items-center justify-center cursor-pointer"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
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
          {askUnmutePrompt && (
            <div className="rounded-xl bg-blue-600/20 border border-blue-400/50 px-3.5 py-2.5 text-xs text-blue-100 flex items-center justify-between gap-3 shrink-0">
              <span>The host asked you to unmute your microphone.</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMuted(false);
                    setAskUnmutePrompt(false);
                  }}
                  className="h-7 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
                >
                  Unmute
                </button>
                <button
                  type="button"
                  onClick={() => setAskUnmutePrompt(false)}
                  className="h-7 px-2.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white font-semibold cursor-pointer"
                >
                  Stay muted
                </button>
              </div>
            </div>
          )}

          {safeRoom.breakoutsOpen && safeRoom.breakoutBroadcast && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-xs text-amber-200 flex items-center gap-2 shrink-0">
              <Radio className="w-3.5 h-3.5 shrink-0" />
              <span>{safeRoom.breakoutBroadcast}</span>
            </div>
          )}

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

          {/* Stage View: Remote/Local Screen Share OR Co-Screen OR Speaker OR Gallery */}
          {coScreenOpen || activeStageScreenStream ? (
            <div className="flex-1 min-h-0 flex flex-col gap-2.5">
              {/* Annotation Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#131A26] border border-slate-800 rounded-xl px-3 py-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {activePresenterName && (
                    <span className="text-[11px] font-semibold text-emerald-300 mr-1.5 flex items-center gap-1">
                      <Monitor className="w-3.5 h-3.5" />
                      {activePresenterName} is sharing
                    </span>
                  )}
                  {coScreenOpen &&
                    (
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

                  {coScreenOpen && activeTool === 'pen' && (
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

                {coScreenOpen && (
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
                )}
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
                  coScreenOpen && activeTool === 'pen'
                    ? 'cursor-crosshair'
                    : coScreenOpen && activeTool === 'note'
                      ? 'cursor-cell'
                      : 'cursor-default'
                }`}
              >
                {activeStageScreenStream ? (
                  <StreamVideo
                    stream={activeStageScreenStream}
                    muted={Boolean(screenStream)}
                    objectFit="contain"
                    className="bg-black"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px]">
                    <Monitor className="w-9 h-9 text-blue-400/80 mb-2" />
                    <p className="text-sm font-semibold text-slate-200">
                      Shared Co-Screen Workspace
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mt-1">
                      Draw directly here, point with the laser, or click &ldquo;Pin Note&rdquo;. Click &ldquo;Share&rdquo; below to broadcast your screen to everyone.
                    </p>
                  </div>
                )}

                {coScreenOpen && (
                  <>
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
                  </>
                )}
              </div>

              {/* Filmstrip */}
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0">
                {visibleParticipants.map((p) => renderTile(p, true))}
              </div>
            </div>
          ) : layout === 'speaker' && focalParticipant ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3">
              <div className="flex-1 min-h-[260px]">{renderTile(focalParticipant, false)}</div>
              {visibleParticipants.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0">
                  {visibleParticipants
                    .filter((p) => p.uid !== focalParticipant.uid)
                    .map((p) => renderTile(p, true))}
                </div>
              )}
            </div>
          ) : (
            <div
              className={`flex-1 min-h-0 w-full grid gap-3 auto-rows-fr overflow-y-auto ${computeMeetingGridClass(
                visibleParticipants.length,
                'gallery',
              )}`}
            >
              {visibleParticipants.map((p) => renderTile(p, false))}
            </div>
          )}

          {/* Floating live reactions */}
          {visibleReactions.length > 0 && (
            <div
              className={`pointer-events-none absolute right-5 flex flex-col items-end gap-1.5 z-20 ${
                layout === 'speaker' || coScreenOpen || activeStageScreenStream ? 'bottom-28' : 'bottom-6'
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

        {/* Right Side Panel (People / Chat / Polls / Q&A / Rooms / Notes) */}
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
            currentBreakoutId={currentBreakoutId}
            onJoinBreakout={setCurrentBreakoutId}
            onSendChat={(body) => onSendMeetingChat?.(body)}
            onMuteAll={() => {
              const nextSeq = safeRoom.muteAllSeq + 1;
              lastMuteAllSeqRef.current = nextSeq;
              onUpdateMeetingControls?.({ muteAllSeq: nextSeq });
              setScreenNotice('All participants have been muted.');
            }}
            onMuteParticipant={(uid) => {
              const nextSeq = (safeRoom.forceMuteTargets[uid] || 0) + 1;
              onUpdateMeetingControls?.({ forceMuteUid: uid, forceMuteSeq: nextSeq });
              setScreenNotice('Mute request sent.');
            }}
            onAskUnmute={(uid) => {
              const nextSeq = (safeRoom.askUnmuteTargets[uid] || 0) + 1;
              onUpdateMeetingControls?.({ askUnmuteUid: uid, askUnmuteSeq: nextSeq });
              setScreenNotice('Asked participant to unmute.');
            }}
            onLowerAllHands={() => {
              const nextSeq = safeRoom.lowerAllHandsSeq + 1;
              onUpdateMeetingControls?.({ lowerAllHandsSeq: nextSeq });
            }}
            onSpotlightUid={(uid) => onUpdateMeetingControls?.({ spotlightUid: uid })}
            onToggleLock={() => onUpdateMeetingControls?.({ locked: !safeRoom.locked })}
            onToggleWaitingRoom={() =>
              onUpdateMeetingControls?.({ waitingRoomEnabled: !safeRoom.waitingRoomEnabled })
            }
            onToggleAllowScreenShare={() =>
              onUpdateMeetingControls?.({ allowScreenShare: !safeRoom.allowScreenShare })
            }
            onToggleAllowChat={() =>
              onUpdateMeetingControls?.({ allowChat: !safeRoom.allowChat })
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
            onCreatePoll={(q, opts) => onCreatePoll?.(q, opts)}
            onVotePoll={(pollId, optionId) => onVotePoll?.(pollId, optionId)}
            onClosePoll={(pollId) => onClosePoll?.(pollId)}
            onAskQuestion={(text) => onAskQuestion?.(text)}
            onUpvoteQuestion={(questionId) => onUpvoteQuestion?.(questionId)}
            onToggleQuestionAnswered={(questionId, answered) =>
              onToggleQuestionAnswered?.(questionId, answered)
            }
            onUpdateBreakouts={(rooms, open, broadcast) =>
              onUpdateBreakouts?.(rooms, open, broadcast)
            }
            onSaveNotes={(notes, actionItems, postToChannel) => {
              onUpdateMeetingControls?.({ notes, actionItems });
              onSaveMeetingNotes?.(notes, actionItems, postToChannel);
            }}
            canPostNotesToChannel={canPostNotesToChannel}
            linkedMeetingNotes={linkedMeetingNotes}
            linkedMeetingActionItems={linkedMeetingActionItems}
            onOpenInviteModal={() => setInviteOpen(true)}
          />
        )}
      </div>

      {/* Invite Modal */}
      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite to meeting"
          className="fixed inset-0 z-[80] bg-black/65 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#131A26] border border-slate-700 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Invite people to {call.title}</h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close invite modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl bg-[#0B1018] border border-slate-800 p-3 space-y-1">
              <p className="text-[11px] text-slate-400">Meeting code</p>
              <p className="text-sm font-mono font-semibold text-white">{meetingCode}</p>
              <p className="text-[11px] text-slate-500 truncate pt-1">{joinUrl}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInvite(false)}
                className="h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedInvite ? 'Copied' : 'Copy link'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyInvite(true)}
                className="h-9 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Copy full invite
              </button>
            </div>
            {invitableMembers.length > 0 && (
              <div className="space-y-2 max-h-44 overflow-y-auto pt-1 border-t border-slate-800">
                <p className="text-[11px] font-semibold text-slate-400">Workspace members</p>
                {invitableMembers.map((m) => {
                  const sent = invitedUids.includes(m.uid);
                  return (
                    <div key={m.uid} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar name={m.displayName} size="sm" />
                        <span className="text-xs text-slate-200 truncate">{m.displayName}</span>
                      </div>
                      <button
                        type="button"
                        disabled={sent}
                        onClick={() => {
                          setInvitedUids((prev) => [...prev, m.uid]);
                          onInviteMember?.(m.uid);
                        }}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          sent
                            ? 'bg-emerald-600/20 text-emerald-300'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        {sent ? 'Invited' : 'Invite'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Meeting Control Bar */}
      <footer className="px-2.5 sm:px-5 py-3 border-t border-slate-800/80 bg-[#0B1018] flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 relative">
        {/* Settings Popover */}
        {settingsOpen && (
          <div className="absolute bottom-[70px] left-4 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#131A26] border border-slate-700 p-3.5 shadow-2xl space-y-3 z-30">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-white">Studio settings</p>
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
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">Speaker output</label>
              <select
                value={selectedOutputId}
                onChange={(e) => setSelectedOutputId(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#0B1018] border border-slate-700 text-xs text-slate-200"
              >
                {outputDevices.length === 0 ? (
                  <option value="">Default speaker</option>
                ) : (
                  outputDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Speaker ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-400">Background effect</label>
              <div className="grid grid-cols-3 gap-1.5">
                {VIRTUAL_BG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVirtualBg(opt.id)}
                    className={`h-7 px-1.5 rounded-lg border text-[10px] font-semibold cursor-pointer truncate ${
                      virtualBg === opt.id
                        ? 'border-blue-400 bg-blue-500/20 text-white'
                        : 'border-slate-700 bg-[#0B1018] text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Mirror my video</span>
              <input
                type="checkbox"
                checked={mirrorVideo}
                onChange={(e) => setMirrorVideo(e.target.checked)}
                className="accent-blue-600"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Audio-only (save data)</span>
              <input
                type="checkbox"
                checked={audioOnlyMode}
                onChange={(e) => setAudioOnlyMode(e.target.checked)}
                className="accent-blue-600"
              />
            </label>
          </div>
        )}

        {/* Security Popover (Host / Co-Host) */}
        {securityOpen && isHostOrCoHost && (
          <div className="absolute bottom-[70px] left-1/2 -translate-x-1/2 w-64 rounded-2xl bg-[#131A26] border border-slate-700 p-3.5 shadow-2xl space-y-2.5 z-30">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                Host security
              </p>
              <button
                type="button"
                onClick={() => setSecurityOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close security"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {[
              {
                label: 'Lock meeting',
                checked: safeRoom.locked,
                toggle: () => onUpdateMeetingControls?.({ locked: !safeRoom.locked }),
              },
              {
                label: 'Enable waiting room',
                checked: safeRoom.waitingRoomEnabled,
                toggle: () =>
                  onUpdateMeetingControls?.({ waitingRoomEnabled: !safeRoom.waitingRoomEnabled }),
              },
              {
                label: 'Allow participants to share screen',
                checked: safeRoom.allowScreenShare,
                toggle: () =>
                  onUpdateMeetingControls?.({ allowScreenShare: !safeRoom.allowScreenShare }),
              },
              {
                label: 'Allow meeting chat',
                checked: safeRoom.allowChat,
                toggle: () => onUpdateMeetingControls?.({ allowChat: !safeRoom.allowChat }),
              },
            ].map((item) => (
              <label key={item.label} className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={item.toggle}
                  className="accent-blue-600"
                />
              </label>
            ))}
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
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            title="Mute / Unmute (M)"
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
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
            className={`h-11 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              videoOff ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-[#1C2536] hover:bg-[#253147] text-white'
            }`}
          >
            {videoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
            <span className="hidden xl:inline">{videoOff ? 'Start video' : 'Video'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen((v) => !v);
              setSecurityOpen(false);
              setReactionsMenuOpen(false);
            }}
            aria-label="Audio and video settings"
            className={`hidden sm:inline-flex h-11 w-11 rounded-xl items-center justify-center cursor-pointer ${
              settingsOpen ? 'bg-blue-600 text-white' : 'bg-[#131A26] hover:bg-[#1C2536] text-slate-300 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Collaboration Tools */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {isHostOrCoHost && (
            <button
              type="button"
              onClick={() => {
                setSecurityOpen((v) => !v);
                setSettingsOpen(false);
                setReactionsMenuOpen(false);
              }}
              aria-label="Security controls"
              className={`hidden md:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                securityOpen ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span className="hidden xl:inline">Security</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => (screenStream ? stopScreenShare(true) : void startScreenShare())}
            aria-label={screenStream ? 'Stop sharing screen' : 'Share screen'}
            className={`h-11 px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              screenStream ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            {screenStream ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
            <span className="hidden md:inline">{screenStream ? 'Stop' : 'Share'}</span>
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
            className={`h-11 px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              coScreenOpen ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <PenTool className="w-4 h-4" />
            <span className="hidden lg:inline">Board</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRaiseHand?.(!isRaisedHand)}
            aria-label={isRaisedHand ? 'Lower hand' : 'Raise hand'}
            title="Raise hand (H)"
            className={`h-11 px-2.5 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isRaisedHand ? 'bg-amber-500 text-slate-950 hover:bg-amber-400' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <Hand className="w-4 h-4" />
            <span className="hidden xl:inline">{isRaisedHand ? 'Lower' : 'Hand'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReactionsMenuOpen((v) => !v);
              setSettingsOpen(false);
              setSecurityOpen(false);
            }}
            aria-label="Send reaction"
            className="h-11 px-2.5 sm:px-3 rounded-xl bg-[#1C2536] hover:bg-[#253147] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Smile className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleCaptions}
            aria-label={captionsOn ? 'Turn off captions' : 'Turn on live captions'}
            className={`hidden sm:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              captionsOn ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <Captions className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleRecording}
            aria-label={isRecording ? 'Stop recording' : 'Record meeting'}
            className={`hidden sm:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isRecording ? 'bg-red-600/20 border border-red-500/40 text-red-300' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Circle className="w-3.5 h-3.5 text-red-400" />}
          </button>
        </div>

        {/* Right: Panels & Leave */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'people' ? null : 'people'))}
            aria-label="Toggle participants panel"
            title="People (P)"
            className={`h-11 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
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
            title="Chat (C)"
            className={`relative h-11 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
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
            onClick={() => setSideTab((t) => (t === 'polls' ? null : 'polls'))}
            aria-label="Toggle live polls"
            className={`hidden md:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1 cursor-pointer ${
              sideTab === 'polls' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            {activePollCount > 0 && (
              <span className="text-[10px] font-bold text-blue-300 tabular-nums">{activePollCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'qa' ? null : 'qa'))}
            aria-label="Toggle Q&A"
            className={`hidden lg:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1 cursor-pointer ${
              sideTab === 'qa' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            {openQaCount > 0 && (
              <span className="text-[10px] font-bold text-amber-300 tabular-nums">{openQaCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'notes' ? null : 'notes'))}
            aria-label="Toggle meeting notes"
            className={`hidden xl:inline-flex h-11 px-2.5 rounded-xl text-xs font-semibold items-center gap-1 cursor-pointer ${
              sideTab === 'notes' ? 'bg-blue-600 text-white' : 'bg-[#1C2536] text-white hover:bg-[#253147]'
            }`}
          >
            <FileText className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleLeave}
            aria-label="Leave meeting"
            className="h-11 px-3.5 sm:px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PhoneOff className="w-4 h-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>

          {isInitiator && onEndCallForAll && (
            <button
              type="button"
              onClick={() => {
                destroyRtc();
                stopLocalMedia();
                stopScreenShare(false);
                stopRecording();
                stopCaptions();
                onEndCallForAll();
              }}
              aria-label="End meeting for all"
              className="hidden lg:inline-flex h-11 px-3 rounded-xl bg-red-950 border border-red-500/40 text-red-100 hover:bg-red-900 text-xs font-semibold items-center cursor-pointer whitespace-nowrap"
            >
              End all
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
