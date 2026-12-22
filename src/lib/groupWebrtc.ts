import { CALL_ICE_SERVERS } from './webrtcCall';

export type TeamCallSignalType = 'offer' | 'answer' | 'candidate' | 'media_state' | 'bye';

export interface MeetingSignalEnvelope {
  id: string;
  fromUid: string;
  toUid: string;
  type: TeamCallSignalType;
  payload: string;
  createdAtMs?: number;
}

export interface MeetingPeerMediaState {
  muted: boolean;
  videoOff: boolean;
  screenSharing: boolean;
  cameraStreamId?: string;
  screenStreamId?: string;
  breakoutRoomId?: string | null;
}

export type ConnectionQuality = 'good' | 'fair' | 'poor';

export interface RemotePeerSnapshot {
  uid: string;
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
  mediaState: MeetingPeerMediaState;
  quality: ConnectionQuality;
  speaking: boolean;
  connectionState: RTCPeerConnectionState | 'new';
}

export interface GroupWebRtcOptions {
  selfUid: string;
  rtcConfig?: RTCConfiguration;
  sendSignal: (msg: { toUid: string; type: TeamCallSignalType; payload: string }) => Promise<void> | void;
  onSnapshot: (peers: Record<string, RemotePeerSnapshot>) => void;
  onPeerStateChanged?: (peerUid: string, state: RTCPeerConnectionState) => void;
}

interface PeerEntry {
  uid: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  queuedCandidates: RTCIceCandidateInit[];
  cameraStream: MediaStream | null;
  screenStream: MediaStream | null;
  incomingStreams: Map<string, MediaStream>;
  mediaState: MeetingPeerMediaState;
  quality: ConnectionQuality;
  speaking: boolean;
  audioCtx: AudioContext | null;
  analyser: AnalyserNode | null;
  analyserSource: MediaStreamAudioSourceNode | null;
  analyserData: Uint8Array<ArrayBuffer> | null;
  camAudioSender: RTCRtpSender | null;
  camVideoSender: RTCRtpSender | null;
  screenVideoSender: RTCRtpSender | null;
  screenAudioSender: RTCRtpSender | null;
  lastBytesReceived: number;
  lastPacketsLost: number;
  lastPacketsReceived: number;
}

const DEFAULT_MEDIA_STATE: MeetingPeerMediaState = {
  muted: false,
  videoOff: false,
  screenSharing: false,
  breakoutRoomId: null,
};

export function createSignalId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `sig_${Date.now().toString(36)}_${rand}`;
}

export class GroupWebRtcEngine {
  private readonly selfUid: string;
  private readonly rtcConfig: RTCConfiguration;
  private readonly sendSignal: GroupWebRtcOptions['sendSignal'];
  private readonly onSnapshot: GroupWebRtcOptions['onSnapshot'];
  private readonly onPeerStateChanged?: GroupWebRtcOptions['onPeerStateChanged'];

  private peers = new Map<string, PeerEntry>();
  private localCameraStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;
  private localMediaState: MeetingPeerMediaState = { ...DEFAULT_MEDIA_STATE };
  private destroyed = false;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private speakerTimer: ReturnType<typeof setInterval> | null = null;
  private emitQueued = false;

  constructor(options: GroupWebRtcOptions) {
    this.selfUid = options.selfUid;
    this.rtcConfig = options.rtcConfig?.iceServers?.length
      ? options.rtcConfig
      : { iceServers: CALL_ICE_SERVERS };
    this.sendSignal = options.sendSignal;
    this.onSnapshot = options.onSnapshot;
    this.onPeerStateChanged = options.onPeerStateChanged;

    if (typeof window !== 'undefined') {
      this.statsTimer = setInterval(() => {
        void this.pollStats();
      }, 4000);
      this.speakerTimer = setInterval(() => {
        this.pollActiveSpeakers();
      }, 220);
    }
  }

  public syncActivePeers(peerUids: string[]): void {
    if (this.destroyed) return;
    const valid = new Set(peerUids.filter((u) => u && u !== this.selfUid));

    for (const [uid] of Array.from(this.peers.entries())) {
      if (!valid.has(uid)) {
        this.removePeer(uid);
      }
    }

    for (const uid of valid) {
      if (!this.peers.has(uid)) {
        const entry = this.ensurePeer(uid);
        // Send our media state so the new peer immediately knows camera/screen stream IDs & mute status
        this.sendMediaState(uid);
        // Initiate an offer only from the impolite side to minimize initial glare
        if (!entry.polite) {
          void this.createAndSendOffer(entry);
        }
      }
    }
    this.scheduleEmit();
  }

  public setLocalCameraStream(stream: MediaStream | null): void {
    if (this.destroyed) return;
    this.localCameraStream = stream;
    this.localMediaState = {
      ...this.localMediaState,
      cameraStreamId: stream?.id,
    };

    const audioTrack = stream?.getAudioTracks()[0] || null;
    const videoTrack = stream?.getVideoTracks()[0] || null;

    for (const entry of this.peers.values()) {
      this.syncCameraTracksForPeer(entry, stream, audioTrack, videoTrack);
    }
    this.broadcastMediaState();
  }

  public setLocalScreenStream(stream: MediaStream | null): void {
    if (this.destroyed) return;
    this.localScreenStream = stream;
    this.localMediaState = {
      ...this.localMediaState,
      screenSharing: Boolean(stream && stream.getVideoTracks().length > 0),
      screenStreamId: stream?.id,
    };

    for (const entry of this.peers.values()) {
      this.syncScreenTracksForPeer(entry, stream);
    }
    this.broadcastMediaState();
  }

  public updateLocalMediaState(patch: Partial<MeetingPeerMediaState>): void {
    if (this.destroyed) return;
    this.localMediaState = {
      ...this.localMediaState,
      ...patch,
      cameraStreamId: this.localCameraStream?.id,
      screenStreamId: this.localScreenStream?.id,
    };
    this.broadcastMediaState();
  }

  public async handleSignal(sig: MeetingSignalEnvelope): Promise<void> {
    if (this.destroyed) return;
    if (!sig.fromUid || sig.fromUid === this.selfUid) return;
    if (sig.toUid !== this.selfUid && sig.toUid !== 'all') return;

    if (sig.type === 'bye') {
      this.removePeer(sig.fromUid);
      this.scheduleEmit();
      return;
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(sig.payload) as Record<string, unknown>;
    } catch {
      return;
    }
    if (!parsed) return;

    if (sig.type === 'media_state') {
      const entry = this.ensurePeer(sig.fromUid);
      const nextState: MeetingPeerMediaState = {
        muted: Boolean(parsed.muted),
        videoOff: Boolean(parsed.videoOff),
        screenSharing: Boolean(parsed.screenSharing),
        cameraStreamId: typeof parsed.cameraStreamId === 'string' ? parsed.cameraStreamId : undefined,
        screenStreamId: typeof parsed.screenStreamId === 'string' ? parsed.screenStreamId : undefined,
        breakoutRoomId:
          typeof parsed.breakoutRoomId === 'string'
            ? parsed.breakoutRoomId
            : parsed.breakoutRoomId === null
              ? null
              : entry.mediaState.breakoutRoomId,
      };
      entry.mediaState = nextState;
      this.classifyPeerStreams(entry);
      this.scheduleEmit();
      return;
    }

    if (typeof RTCPeerConnection === 'undefined') return;
    const entry = this.ensurePeer(sig.fromUid);
    const pc = entry.pc;

    try {
      if (sig.type === 'offer' || sig.type === 'answer') {
        const sdp = typeof parsed.sdp === 'string' ? parsed.sdp : '';
        const descType = parsed.type === 'answer' ? 'answer' : 'offer';
        if (!sdp) return;

        const description = { type: descType, sdp } as RTCSessionDescriptionInit;
        const readyForOffer =
          !entry.makingOffer && (pc.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
        const offerCollision = descType === 'offer' && !readyForOffer;

        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) {
          return;
        }

        entry.isSettingRemoteAnswerPending = descType === 'answer';
        await pc.setRemoteDescription(description);
        entry.isSettingRemoteAnswerPending = false;

        // Flush any ICE candidates queued before remoteDescription arrived
        if (entry.queuedCandidates.length > 0) {
          const pending = entry.queuedCandidates.splice(0, entry.queuedCandidates.length);
          for (const cand of pending) {
            try {
              await pc.addIceCandidate(cand);
            } catch {
              // Ignore stale candidate
            }
          }
        }

        if (descType === 'offer') {
          await pc.setLocalDescription();
          if (pc.localDescription) {
            await this.sendSignal({
              toUid: entry.uid,
              type: 'answer',
              payload: JSON.stringify({
                type: pc.localDescription.type,
                sdp: pc.localDescription.sdp,
              }),
            });
          }
        }
      } else if (sig.type === 'candidate') {
        const candidate = parsed.candidate;
        if (!candidate) return;
        try {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(parsed as unknown as RTCIceCandidateInit);
          } else {
            entry.queuedCandidates.push(parsed as unknown as RTCIceCandidateInit);
          }
        } catch {
          if (!entry.ignoreOffer) {
            // Suppress transient ICE errors across restrictive NATs
          }
        }
      }
    } catch {
      entry.isSettingRemoteAnswerPending = false;
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    if (this.speakerTimer) {
      clearInterval(this.speakerTimer);
      this.speakerTimer = null;
    }
    try {
      void this.sendSignal({
        toUid: 'all',
        type: 'bye',
        payload: JSON.stringify({ uid: this.selfUid }),
      });
    } catch {
      // Ignore teardown send errors
    }
    for (const uid of Array.from(this.peers.keys())) {
      this.removePeer(uid);
    }
  }

  private ensurePeer(uid: string): PeerEntry {
    const existing = this.peers.get(uid);
    if (existing) return existing;

    const pc = new RTCPeerConnection(this.rtcConfig);
    const entry: PeerEntry = {
      uid,
      pc,
      polite: this.selfUid.localeCompare(uid) > 0,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      queuedCandidates: [],
      cameraStream: null,
      screenStream: null,
      incomingStreams: new Map(),
      mediaState: { ...DEFAULT_MEDIA_STATE },
      quality: 'good',
      speaking: false,
      audioCtx: null,
      analyser: null,
      analyserSource: null,
      analyserData: null,
      camAudioSender: null,
      camVideoSender: null,
      screenVideoSender: null,
      screenAudioSender: null,
      lastBytesReceived: 0,
      lastPacketsLost: 0,
      lastPacketsReceived: 0,
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate || this.destroyed) return;
      void this.sendSignal({
        toUid: uid,
        type: 'candidate',
        payload: JSON.stringify(event.candidate.toJSON()),
      });
    };

    pc.onnegotiationneeded = () => {
      if (this.destroyed) return;
      void this.createAndSendOffer(entry);
    };

    pc.ontrack = (event) => {
      if (this.destroyed) return;
      const incoming = event.streams[0] || new MediaStream([event.track]);
      entry.incomingStreams.set(incoming.id, incoming);
      // Re-classify whenever a new track arrives or ends
      event.track.onended = () => {
        this.classifyPeerStreams(entry);
        this.scheduleEmit();
      };
      this.classifyPeerStreams(entry);
      if (event.track.kind === 'audio') {
        this.attachAudioAnalyser(entry, incoming);
      }
      this.scheduleEmit();
    };

    pc.onconnectionstatechange = () => {
      this.onPeerStateChanged?.(uid, pc.connectionState);
      if (pc.connectionState === 'failed') {
        try {
          pc.restartIce();
        } catch {
          // Ignore unsupported restartIce
        }
      }
      this.scheduleEmit();
    };

    // Attach current local camera & screen tracks
    if (this.localCameraStream) {
      this.syncCameraTracksForPeer(
        entry,
        this.localCameraStream,
        this.localCameraStream.getAudioTracks()[0] || null,
        this.localCameraStream.getVideoTracks()[0] || null,
      );
    }
    if (this.localScreenStream) {
      this.syncScreenTracksForPeer(entry, this.localScreenStream);
    }

    this.peers.set(uid, entry);
    return entry;
  }

  private async createAndSendOffer(entry: PeerEntry): Promise<void> {
    if (this.destroyed || entry.makingOffer) return;
    if (entry.pc.signalingState !== 'stable') return;
    try {
      entry.makingOffer = true;
      await entry.pc.setLocalDescription();
      if (entry.pc.localDescription) {
        await this.sendSignal({
          toUid: entry.uid,
          type: 'offer',
          payload: JSON.stringify({
            type: entry.pc.localDescription.type,
            sdp: entry.pc.localDescription.sdp,
          }),
        });
      }
    } catch {
      // Ignore transient signaling race; polite-peer retry will handle
    } finally {
      entry.makingOffer = false;
    }
  }

  private syncCameraTracksForPeer(
    entry: PeerEntry,
    stream: MediaStream | null,
    audioTrack: MediaStreamTrack | null,
    videoTrack: MediaStreamTrack | null,
  ): void {
    const pc = entry.pc;
    if (entry.camAudioSender) {
      void entry.camAudioSender.replaceTrack(audioTrack).catch(() => undefined);
    } else if (audioTrack && stream) {
      try {
        entry.camAudioSender = pc.addTrack(audioTrack, stream);
      } catch {
        // Ignore duplicate track
      }
    }

    if (entry.camVideoSender) {
      void entry.camVideoSender.replaceTrack(videoTrack).catch(() => undefined);
    } else if (videoTrack && stream) {
      try {
        entry.camVideoSender = pc.addTrack(videoTrack, stream);
      } catch {
        // Ignore duplicate track
      }
    }
  }

  private syncScreenTracksForPeer(entry: PeerEntry, stream: MediaStream | null): void {
    const pc = entry.pc;
    const screenVideo = stream?.getVideoTracks()[0] || null;
    const screenAudio = stream?.getAudioTracks()[0] || null;

    if (screenVideo && stream) {
      if (entry.screenVideoSender) {
        void entry.screenVideoSender.replaceTrack(screenVideo).catch(() => undefined);
      } else {
        try {
          entry.screenVideoSender = pc.addTrack(screenVideo, stream);
        } catch {
          // Ignore duplicate
        }
      }
    } else if (entry.screenVideoSender) {
      try {
        pc.removeTrack(entry.screenVideoSender);
      } catch {
        // Ignore
      }
      entry.screenVideoSender = null;
    }

    if (screenAudio && stream) {
      if (entry.screenAudioSender) {
        void entry.screenAudioSender.replaceTrack(screenAudio).catch(() => undefined);
      } else {
        try {
          entry.screenAudioSender = pc.addTrack(screenAudio, stream);
        } catch {
          // Ignore
        }
      }
    } else if (entry.screenAudioSender) {
      try {
        pc.removeTrack(entry.screenAudioSender);
      } catch {
        // Ignore
      }
      entry.screenAudioSender = null;
    }
  }

  private classifyPeerStreams(entry: PeerEntry): void {
    const allStreams = Array.from(entry.incomingStreams.values()).filter((s) =>
      s.getTracks().some((t) => t.readyState === 'live'),
    );

    const declaredCamId = entry.mediaState.cameraStreamId;
    const declaredScreenId = entry.mediaState.screenStreamId;

    let cam: MediaStream | null = null;
    let screen: MediaStream | null = null;

    if (declaredScreenId) {
      screen = entry.incomingStreams.get(declaredScreenId) || null;
    }
    if (declaredCamId) {
      cam = entry.incomingStreams.get(declaredCamId) || null;
    }

    for (const s of allStreams) {
      if (s.id === declaredScreenId) {
        screen = s;
      } else if (s.id === declaredCamId) {
        cam = s;
      } else if (!cam) {
        cam = s;
      } else if (!screen && s.id !== cam.id && s.getVideoTracks().length > 0) {
        screen = s;
      }
    }

    if (!entry.mediaState.screenSharing) {
      screen = null;
    } else if (screen && !screen.getVideoTracks().some((t) => t.readyState === 'live')) {
      screen = null;
    }

    entry.cameraStream = cam;
    entry.screenStream = screen;
  }

  private attachAudioAnalyser(entry: PeerEntry, stream: MediaStream): void {
    if (typeof window === 'undefined') return;
    if (entry.analyser) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      entry.audioCtx = ctx;
      entry.analyserSource = source;
      entry.analyser = analyser;
      entry.analyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      // Ignore Web Audio restriction
    }
  }

  private pollActiveSpeakers(): void {
    if (this.destroyed) return;
    let changed = false;
    for (const entry of this.peers.values()) {
      if (!entry.analyser || !entry.analyserData || entry.mediaState.muted) {
        if (entry.speaking) {
          entry.speaking = false;
          changed = true;
        }
        continue;
      }
      entry.analyser.getByteFrequencyData(entry.analyserData);
      let sum = 0;
      for (let i = 0; i < entry.analyserData.length; i += 1) {
        sum += entry.analyserData[i];
      }
      const avg = sum / Math.max(1, entry.analyserData.length);
      const isSpeaking = avg > 18;
      if (isSpeaking !== entry.speaking) {
        entry.speaking = isSpeaking;
        changed = true;
      }
    }
    if (changed) this.scheduleEmit();
  }

  private async pollStats(): Promise<void> {
    if (this.destroyed) return;
    let changed = false;
    for (const entry of this.peers.values()) {
      if (entry.pc.connectionState !== 'connected') continue;
      try {
        const stats = await entry.pc.getStats();
        let rttMs = 0;
        let packetsLost = 0;
        let packetsReceived = 0;
        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            if (typeof report.currentRoundTripTime === 'number') {
              rttMs = report.currentRoundTripTime * 1000;
            }
          }
          if (report.type === 'inbound-rtp' && (report.kind === 'audio' || report.kind === 'video')) {
            packetsLost += Number(report.packetsLost || 0);
            packetsReceived += Number(report.packetsReceived || 0);
          }
        });

        const deltaLost = Math.max(0, packetsLost - entry.lastPacketsLost);
        const deltaRecv = Math.max(0, packetsReceived - entry.lastPacketsReceived);
        entry.lastPacketsLost = packetsLost;
        entry.lastPacketsReceived = packetsReceived;
        const lossRate = deltaRecv + deltaLost > 0 ? deltaLost / (deltaRecv + deltaLost) : 0;

        const nextQuality: ConnectionQuality =
          lossRate > 0.08 || rttMs > 380
            ? 'poor'
            : lossRate > 0.03 || rttMs > 180
              ? 'fair'
              : 'good';

        if (nextQuality !== entry.quality) {
          entry.quality = nextQuality;
          changed = true;
        }
      } catch {
        // Ignore transient getStats error
      }
    }
    if (changed) this.scheduleEmit();
  }

  private broadcastMediaState(): void {
    void this.sendSignal({
      toUid: 'all',
      type: 'media_state',
      payload: JSON.stringify(this.localMediaState),
    });
  }

  private sendMediaState(toUid: string): void {
    void this.sendSignal({
      toUid,
      type: 'media_state',
      payload: JSON.stringify(this.localMediaState),
    });
  }

  private removePeer(uid: string): void {
    const entry = this.peers.get(uid);
    if (!entry) return;
    try {
      entry.analyserSource?.disconnect();
    } catch {
      // Ignore
    }
    try {
      void entry.audioCtx?.close();
    } catch {
      // Ignore
    }
    try {
      entry.pc.onicecandidate = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.close();
    } catch {
      // Ignore
    }
    this.peers.delete(uid);
  }

  private scheduleEmit(): void {
    if (this.emitQueued || this.destroyed) return;
    this.emitQueued = true;
    queueMicrotask(() => {
      this.emitQueued = false;
      if (this.destroyed) return;
      const out: Record<string, RemotePeerSnapshot> = {};
      for (const [uid, entry] of this.peers.entries()) {
        out[uid] = {
          uid,
          cameraStream: entry.cameraStream,
          screenStream: entry.screenStream,
          mediaState: { ...entry.mediaState },
          quality: entry.quality,
          speaking: entry.speaking,
          connectionState: entry.pc.connectionState || 'new',
        };
      }
      this.onSnapshot(out);
    });
  }
}
