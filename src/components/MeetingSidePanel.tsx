import { useMemo, useRef, useState, useEffect, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  FileText,
  Hand,
  HelpCircle,
  LayoutGrid,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  Plus,
  Radio,
  Search,
  Send,
  Shield,
  Sparkles,
  ThumbsUp,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  VideoOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import {
  autoAssignBreakoutRooms,
  type BreakoutRoom,
  type MeetingChatMessage,
  type MeetingRoomLiveState,
} from '../lib/enterpriseLogic';
import type { ConnectionQuality, MeetingPeerMediaState } from '../lib/groupWebrtc';

export type MeetingSideTab = 'people' | 'chat' | 'polls' | 'qa' | 'rooms' | 'notes';

export interface MeetingRosterPerson {
  uid: string;
  name: string;
  role: string;
  connected?: boolean;
  speaking?: boolean;
  quality?: ConnectionQuality;
  mediaState?: MeetingPeerMediaState;
}

interface MeetingSidePanelProps {
  activeTab: MeetingSideTab;
  onChangeTab: (tab: MeetingSideTab) => void;
  onClose: () => void;
  meetingTitle: string;
  meetingAgenda?: string;
  meetingCode: string;
  joinUrl: string;
  currentUid: string;
  hostUid: string;
  isHostOrCoHost: boolean;
  participants: MeetingRosterPerson[];
  pinnedUid: string | null;
  onPinUid: (uid: string | null) => void;
  roomState: MeetingRoomLiveState;
  unreadChatCount: number;
  currentBreakoutId: string | null;
  onJoinBreakout: (roomId: string | null) => void;
  onSendChat: (body: string) => void;
  onMuteAll: () => void;
  onMuteParticipant: (uid: string) => void;
  onAskUnmute: (uid: string) => void;
  onLowerAllHands: () => void;
  onSpotlightUid: (uid: string | null) => void;
  onToggleLock: () => void;
  onToggleWaitingRoom: () => void;
  onToggleAllowScreenShare: () => void;
  onToggleAllowChat: () => void;
  onAdmitUser: (uid: string) => void;
  onAdmitAll: () => void;
  onRemoveUser: (uid: string) => void;
  onToggleCoHost: (uid: string) => void;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionId: string) => void;
  onClosePoll: (pollId: string) => void;
  onAskQuestion: (text: string) => void;
  onUpvoteQuestion: (questionId: string) => void;
  onToggleQuestionAnswered: (questionId: string, answered: boolean) => void;
  onUpdateBreakouts: (rooms: BreakoutRoom[], open: boolean, broadcast?: string) => void;
  onSaveNotes: (notes: string, actionItems: string[], postToChannel: boolean) => void;
  canPostNotesToChannel: boolean;
  linkedMeetingNotes?: string;
  linkedMeetingActionItems?: string[];
  onOpenInviteModal?: () => void;
}

export function MeetingSidePanel({
  activeTab,
  onChangeTab,
  onClose,
  meetingTitle,
  meetingAgenda,
  meetingCode,
  joinUrl,
  currentUid,
  hostUid,
  isHostOrCoHost,
  participants,
  pinnedUid,
  onPinUid,
  roomState,
  unreadChatCount,
  currentBreakoutId,
  onJoinBreakout,
  onSendChat,
  onMuteAll,
  onMuteParticipant,
  onAskUnmute,
  onLowerAllHands,
  onSpotlightUid,
  onToggleLock,
  onToggleWaitingRoom,
  onToggleAllowScreenShare,
  onToggleAllowChat,
  onAdmitUser,
  onAdmitAll,
  onRemoveUser,
  onToggleCoHost,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onAskQuestion,
  onUpvoteQuestion,
  onToggleQuestionAnswered,
  onUpdateBreakouts,
  onSaveNotes,
  canPostNotesToChannel,
  linkedMeetingNotes,
  linkedMeetingActionItems,
  onOpenInviteModal,
}: MeetingSidePanelProps) {
  const [search, setSearch] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Polls composer state
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState<string[]>(['', '']);

  // Q&A composer state
  const [qaDraft, setQaDraft] = useState('');

  // Breakout setup state
  const [breakoutCount, setBreakoutCount] = useState(2);
  const [broadcastDraft, setBroadcastDraft] = useState('');

  // Notes state
  const [notesDraft, setNotesDraft] = useState(roomState.notes || linkedMeetingNotes || '');
  const [actionsDraft, setActionsDraft] = useState(
    (roomState.actionItems.length > 0 ? roomState.actionItems : linkedMeetingActionItems || []).join('; '),
  );
  const [notesSavedNotice, setNotesSavedNotice] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (roomState.notes && !notesDraft) setNotesDraft(roomState.notes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomState.notes]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTab, roomState.chat.length]);

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? participants.filter((p) => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q))
      : participants;
    return [...list].sort((a, b) => {
      const aHand = roomState.raisedHandUids.includes(a.uid) ? 1 : 0;
      const bHand = roomState.raisedHandUids.includes(b.uid) ? 1 : 0;
      if (aHand !== bHand) return bHand - aHand;
      const aSpeak = a.speaking ? 1 : 0;
      const bSpeak = b.speaking ? 1 : 0;
      if (aSpeak !== bSpeak) return bSpeak - aSpeak;
      const aHost = a.uid === hostUid || roomState.coHostUids.includes(a.uid) ? 1 : 0;
      const bHost = b.uid === hostUid || roomState.coHostUids.includes(b.uid) ? 1 : 0;
      if (aHost !== bHost) return bHost - aHost;
      return a.name.localeCompare(b.name);
    });
  }, [participants, search, roomState.raisedHandUids, roomState.coHostUids, hostUid]);

  const waitingList = useMemo(
    () =>
      roomState.waitingUids.map((uid) => {
        const found = participants.find((p) => p.uid === uid);
        return { uid, name: found?.name || uid };
      }),
    [roomState.waitingUids, participants],
  );

  const sortedQuestions = useMemo(
    () =>
      [...roomState.questions].sort((a, b) => {
        if (a.answered !== b.answered) return a.answered ? 1 : -1;
        if (b.upvoteUids.length !== a.upvoteUids.length) {
          return b.upvoteUids.length - a.upvoteUids.length;
        }
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [roomState.questions],
  );

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    if (!roomState.allowChat && !isHostOrCoHost) return;
    onSendChat(trimmed);
    setChatDraft('');
  };

  const handleCreatePollSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = pollQ.trim();
    const cleanOpts = pollOpts.map((o) => o.trim()).filter(Boolean);
    if (!q || cleanOpts.length < 2) return;
    onCreatePoll(q, cleanOpts);
    setPollQ('');
    setPollOpts(['', '']);
  };

  const handleAskQuestionSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = qaDraft.trim();
    if (!text) return;
    onAskQuestion(text);
    setQaDraft('');
  };

  const handleAutoAssignBreakouts = () => {
    const rooms = autoAssignBreakoutRooms(
      participants.map((p) => p.uid),
      breakoutCount,
      'Room',
    );
    onUpdateBreakouts(rooms, roomState.breakoutsOpen);
  };

  const handleMoveParticipantRoom = (uid: string, targetRoomId: string) => {
    const nextRooms = roomState.breakoutRooms.map((r) => {
      const cleaned = r.participantUids.filter((u) => u !== uid);
      return r.id === targetRoomId ? { ...r, participantUids: [...cleaned, uid] } : { ...r, participantUids: cleaned };
    });
    onUpdateBreakouts(nextRooms, roomState.breakoutsOpen);
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const handleSaveNotesClick = (postToChannel: boolean) => {
    const items = actionsDraft
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveNotes(notesDraft, items, postToChannel);
    setNotesSavedNotice(postToChannel ? 'Saved and posted to channel' : 'Meeting notes saved');
    setTimeout(() => setNotesSavedNotice(null), 2600);
  };

  const activePollCount = roomState.polls.filter((p) => !p.closed).length;
  const openQaCount = roomState.questions.filter((q) => !q.answered).length;

  return (
    <aside
      aria-label="Meeting side panel"
      className="w-full lg:w-[360px] h-[380px] lg:h-full bg-[#131A26] border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Tabs header */}
      <div className="px-2.5 py-2 border-b border-slate-800 flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-0.5 p-1 bg-[#0B1018] rounded-lg flex-1 min-w-0 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'people', label: 'People', icon: Users, count: participants.length },
              { id: 'chat', label: 'Chat', icon: MessageSquare, count: unreadChatCount },
              { id: 'polls', label: 'Polls', icon: BarChart3, count: activePollCount },
              { id: 'qa', label: 'Q&A', icon: HelpCircle, count: openQaCount },
              { id: 'rooms', label: 'Rooms', icon: LayoutGrid, count: roomState.breakoutsOpen ? roomState.breakoutRooms.length : 0 },
              { id: 'notes', label: 'Notes', icon: FileText, count: 0 },
            ] as const
          ).map(({ id, label, icon: Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                title={label}
                className={`h-8 px-2 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'bg-[#1C2536] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline lg:hidden xl:inline">{label}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] tabular-nums ${
                      id === 'chat' || id === 'polls' ? 'text-blue-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close side panel"
          className="h-8 w-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* People Tab */}
      {activeTab === 'people' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-3 border-b border-slate-800/80 space-y-2.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-slate-100 text-xs font-semibold inline-flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="truncate">
                  {copiedLink ? 'Invite link copied' : `Copy · ${meetingCode}`}
                </span>
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </button>
              {onOpenInviteModal && (
                <button
                  type="button"
                  onClick={onOpenInviteModal}
                  className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  Invite
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search participants"
                className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            {isHostOrCoHost && (
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onMuteAll}
                    className="h-8 px-2 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <MicOff className="w-3 h-3 text-amber-400 shrink-0" />
                    Mute all
                  </button>
                  <button
                    type="button"
                    onClick={onLowerAllHands}
                    disabled={roomState.raisedHandUids.length === 0}
                    className="h-8 px-2 rounded-lg bg-[#1C2536] hover:bg-[#253147] disabled:opacity-45 text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Hand className="w-3 h-3 text-amber-300 shrink-0" />
                    Lower hands
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleLock}
                    className={`h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                      roomState.locked
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-[#1C2536] hover:bg-[#253147] text-slate-200'
                    }`}
                  >
                    {roomState.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {roomState.locked ? 'Locked' : 'Lock room'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleWaitingRoom}
                    className={`h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                      roomState.waitingRoomEnabled
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                        : 'bg-[#1C2536] hover:bg-[#253147] text-slate-200'
                    }`}
                  >
                    <Shield className="w-3 h-3" />
                    Lobby {roomState.waitingRoomEnabled ? 'on' : 'off'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleAllowScreenShare}
                    className={`h-7 px-2 rounded-lg text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap border ${
                      roomState.allowScreenShare
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    Screen share: {roomState.allowScreenShare ? 'On' : 'Host only'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAllowChat}
                    className={`h-7 px-2 rounded-lg text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap border ${
                      roomState.allowChat
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    Chat: {roomState.allowChat ? 'On' : 'Paused'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {isHostOrCoHost && waitingList.length > 0 && (
              <div className="p-3 bg-blue-950/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-blue-200">
                    Waiting room · <span className="tabular-nums">{waitingList.length}</span>
                  </p>
                  <button
                    type="button"
                    onClick={onAdmitAll}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Admit all
                  </button>
                </div>
                {waitingList.map((w) => (
                  <div key={w.uid} className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-200 truncate">{w.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdmitUser(w.uid)}
                        className="h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Admit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveUser(w.uid)}
                        className="h-7 px-2 rounded-md text-slate-400 hover:text-rose-300 hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                      >
                        Deny
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {filteredParticipants.map((p) => {
              const isHost = p.uid === hostUid;
              const isCoHost = roomState.coHostUids.includes(p.uid);
              const handRaised = roomState.raisedHandUids.includes(p.uid);
              const isPinned = pinnedUid === p.uid;
              const isSpotlight = roomState.spotlightUid === p.uid;
              const isMuted = p.mediaState?.muted;
              const isCamOff = p.mediaState?.videoOff;
              return (
                <div
                  key={p.uid}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-[#1C2536]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`rounded-full ${p.speaking ? 'ring-2 ring-emerald-400' : ''}`}>
                      <Avatar name={p.name} size="sm" online={p.connected !== false} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {p.name}
                        {p.uid === currentUid ? ' (You)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate capitalize flex items-center gap-1">
                        <span>{isHost ? 'Host' : isCoHost ? 'Co-host' : p.role}</span>
                        {isSpotlight && <span className="text-amber-300">· Spotlight</span>}
                        {handRaised && <span className="text-amber-400">· Hand</span>}
                        {p.speaking && <span className="text-emerald-400">· Speaking</span>}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {handRaised && (
                      <Hand className="w-3.5 h-3.5 text-amber-400 mr-0.5" aria-label="Hand raised" />
                    )}
                    {isCamOff && <VideoOff className="w-3 h-3 text-slate-500 mr-0.5" aria-label="Camera off" />}
                    {isHostOrCoHost && p.uid !== currentUid ? (
                      <button
                        type="button"
                        onClick={() => (isMuted ? onAskUnmute(p.uid) : onMuteParticipant(p.uid))}
                        title={isMuted ? 'Ask to unmute' : 'Mute participant'}
                        className={`h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                          isMuted
                            ? 'text-rose-400 hover:bg-slate-800'
                            : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800'
                        }`}
                      >
                        {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      </button>
                    ) : isMuted ? (
                      <MicOff className="w-3.5 h-3.5 text-rose-400 mr-0.5" aria-label="Muted" />
                    ) : null}

                    <button
                      type="button"
                      onClick={() => onPinUid(isPinned ? null : p.uid)}
                      aria-label={isPinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
                      title="Pin for me"
                      className={`h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                        isPinned
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>

                    {isHostOrCoHost && (
                      <button
                        type="button"
                        onClick={() => onSpotlightUid(isSpotlight ? null : p.uid)}
                        title={isSpotlight ? 'Remove spotlight' : 'Spotlight for everyone'}
                        className={`h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                          isSpotlight
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {isHostOrCoHost && p.uid !== hostUid && p.uid !== currentUid && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleCoHost(p.uid)}
                          title={isCoHost ? 'Remove co-host' : 'Make co-host'}
                          className={`h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                            isCoHost
                              ? 'text-emerald-400 bg-emerald-500/15'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveUser(p.uid)}
                          title="Remove from meeting"
                          className="h-7 w-7 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* In-Meeting Chat Tab */}
      {activeTab === 'chat' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 bg-[#0B1018]/60 border-b border-slate-800 text-[11px] text-slate-400 shrink-0">
            {roomState.allowChat || isHostOrCoHost
              ? `Messages sent here sync live with everyone in ${meetingTitle}.`
              : 'Chat is currently paused by the host.'}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {roomState.chat.length === 0 ? (
              <div className="py-10 text-center space-y-1">
                <MessageSquare className="w-6 h-6 text-slate-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-300">No messages yet</p>
                <p className="text-[11px] text-slate-500">
                  Share links, questions, or quick updates during the call.
                </p>
              </div>
            ) : (
              roomState.chat.map((msg: MeetingChatMessage) => {
                const mine = msg.senderUid === currentUid;
                return (
                  <div key={msg.id} className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-[11px] font-semibold ${mine ? 'text-blue-400' : 'text-slate-200'}`}>
                        {mine ? 'You' : msg.senderName}
                      </span>
                      <span className="text-[10px] text-slate-500 tabular-nums">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed break-words">{msg.body}</p>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>
          <form
            onSubmit={handleChatSubmit}
            className="p-2.5 border-t border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={chatDraft}
              disabled={!roomState.allowChat && !isHostOrCoHost}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={
                !roomState.allowChat && !isHostOrCoHost
                  ? 'Chat paused by host'
                  : 'Send a message to everyone'
              }
              maxLength={600}
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!chatDraft.trim() || (!roomState.allowChat && !isHostOrCoHost)}
              aria-label="Send meeting chat message"
              className="h-9 w-9 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Live Polls Tab */}
      {activeTab === 'polls' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto p-3 gap-3">
          {isHostOrCoHost && (
            <form
              onSubmit={handleCreatePollSubmit}
              className="p-3 rounded-xl bg-[#0B1018] border border-slate-800 space-y-2 shrink-0"
            >
              <p className="text-[11px] font-semibold text-slate-300">Launch a live poll</p>
              <input
                type="text"
                value={pollQ}
                onChange={(e) => setPollQ(e.target.value)}
                placeholder="Ask the room a question..."
                maxLength={140}
                className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <div className="space-y-1.5">
                {pollOpts.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      setPollOpts((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Option ${idx + 1}`}
                    maxLength={80}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                {pollOpts.length < 4 ? (
                  <button
                    type="button"
                    onClick={() => setPollOpts((prev) => [...prev, ''])}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add option
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={!pollQ.trim() || pollOpts.filter((o) => o.trim()).length < 2}
                  className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Launch poll
                </button>
              </div>
            </form>
          )}

          {roomState.polls.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <BarChart3 className="w-6 h-6 text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-300">No polls yet</p>
              <p className="text-[11px] text-slate-500">
                {isHostOrCoHost
                  ? 'Run a quick pulse check with everyone on the call.'
                  : 'Polls created by the host will appear here.'}
              </p>
            </div>
          ) : (
            roomState.polls.map((poll) => {
              const totalVotes = poll.options.reduce((sum, o) => sum + o.voterUids.length, 0);
              return (
                <div
                  key={poll.id}
                  className="p-3 rounded-xl bg-[#0B1018] border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 leading-snug">{poll.question}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                        {totalVotes} vote{totalVotes === 1 ? '' : 's'} · {poll.closed ? 'Closed' : 'Live'}
                      </p>
                    </div>
                    {isHostOrCoHost && !poll.closed && (
                      <button
                        type="button"
                        onClick={() => onClosePoll(poll.id)}
                        className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                      >
                        End
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {poll.options.map((opt) => {
                      const pct = totalVotes > 0 ? Math.round((opt.voterUids.length / totalVotes) * 100) : 0;
                      const picked = opt.voterUids.includes(currentUid);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={poll.closed}
                          onClick={() => onVotePoll(poll.id, opt.id)}
                          className={`w-full relative overflow-hidden rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${
                            picked ? 'border-blue-500 bg-blue-950/30' : 'border-slate-700 bg-[#131A26] hover:border-slate-600'
                          }`}
                        >
                          <div
                            className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                              picked ? 'bg-blue-600/30' : 'bg-slate-700/35'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-2">
                            <span className="text-slate-100 truncate">{opt.label}</span>
                            <span className="text-[11px] font-semibold text-slate-300 tabular-nums shrink-0">
                              {pct}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Q&A Tab */}
      {activeTab === 'qa' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <form
            onSubmit={handleAskQuestionSubmit}
            className="p-2.5 border-b border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={qaDraft}
              onChange={(e) => setQaDraft(e.target.value)}
              placeholder="Ask a question..."
              maxLength={240}
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!qaDraft.trim()}
              aria-label="Submit question"
              className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Ask
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {sortedQuestions.length === 0 ? (
              <div className="py-10 text-center space-y-1">
                <HelpCircle className="w-6 h-6 text-slate-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-300">No questions yet</p>
                <p className="text-[11px] text-slate-500">
                  Submit and upvote questions so the speaker can answer them cleanly.
                </p>
              </div>
            ) : (
              sortedQuestions.map((q) => {
                const upvoted = q.upvoteUids.includes(currentUid);
                return (
                  <div
                    key={q.id}
                    className={`p-2.5 rounded-xl border space-y-2 ${
                      q.answered
                        ? 'bg-emerald-950/20 border-emerald-800/40'
                        : 'bg-[#0B1018] border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-slate-100 leading-relaxed">{q.text}</p>
                      <button
                        type="button"
                        onClick={() => onUpvoteQuestion(q.id)}
                        className={`shrink-0 h-7 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums cursor-pointer ${
                          upvoted
                            ? 'bg-blue-600/25 border-blue-500 text-blue-300'
                            : 'bg-[#131A26] border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        {q.upvoteUids.length}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span>
                        {q.authorName} · {formatTime(q.createdAt)}
                        {q.answered ? ' · Answered' : ''}
                      </span>
                      {isHostOrCoHost && (
                        <button
                          type="button"
                          onClick={() => onToggleQuestionAnswered(q.id, !q.answered)}
                          className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                        >
                          {q.answered ? 'Reopen' : 'Mark answered'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Breakout Rooms Tab */}
      {activeTab === 'rooms' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto p-3 gap-3">
          {roomState.breakoutBroadcast && (
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
              <Radio className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{roomState.breakoutBroadcast}</span>
            </div>
          )}

          {isHostOrCoHost && (
            <div className="p-3 rounded-xl bg-[#0B1018] border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="br-count" className="text-[11px] font-semibold text-slate-300">
                  Breakout rooms
                </label>
                <select
                  id="br-count"
                  value={breakoutCount}
                  onChange={(e) => setBreakoutCount(Number(e.target.value))}
                  className="h-7 px-2 rounded-md bg-[#131A26] border border-slate-700 text-xs text-slate-100"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} rooms
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoAssignBreakouts}
                  className="h-8 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-slate-100 text-[11px] font-semibold cursor-pointer"
                >
                  Auto-assign
                </button>
                <button
                  type="button"
                  disabled={roomState.breakoutRooms.length === 0}
                  onClick={() =>
                    onUpdateBreakouts(roomState.breakoutRooms, !roomState.breakoutsOpen)
                  }
                  className={`h-8 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-45 ${
                    roomState.breakoutsOpen
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {roomState.breakoutsOpen ? 'Close rooms' : 'Open rooms'}
                </button>
              </div>
              {roomState.breakoutsOpen && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={broadcastDraft}
                    onChange={(e) => setBroadcastDraft(e.target.value)}
                    placeholder="Broadcast to all rooms..."
                    maxLength={140}
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    disabled={!broadcastDraft.trim()}
                    onClick={() => {
                      onUpdateBreakouts(roomState.breakoutRooms, true, broadcastDraft.trim());
                      setBroadcastDraft('');
                    }}
                    className="h-8 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-45 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              )}
            </div>
          )}

          {currentBreakoutId && (
            <button
              type="button"
              onClick={() => onJoinBreakout(null)}
              className="w-full h-9 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-blue-300 text-xs font-semibold cursor-pointer"
            >
              Return to Main Room
            </button>
          )}

          {roomState.breakoutRooms.length === 0 ? (
            <div className="py-8 text-center space-y-1">
              <LayoutGrid className="w-6 h-6 text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-300">No breakout rooms</p>
              <p className="text-[11px] text-slate-500">
                {isHostOrCoHost
                  ? 'Use Auto-assign to split participants into focused small-group rooms.'
                  : 'When the host opens breakout rooms, you can join yours here.'}
              </p>
            </div>
          ) : (
            roomState.breakoutRooms.map((room) => {
              const isHere = currentBreakoutId === room.id;
              const isAssigned = room.participantUids.includes(currentUid);
              return (
                <div
                  key={room.id}
                  className={`p-3 rounded-xl border space-y-2 ${
                    isHere
                      ? 'bg-blue-950/30 border-blue-500/50'
                      : 'bg-[#0B1018] border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-100">{room.name}</p>
                      <p className="text-[10px] text-slate-500 tabular-nums">
                        {room.participantUids.length} assigned
                        {isAssigned ? ' · Your room' : ''}
                      </p>
                    </div>
                    {roomState.breakoutsOpen && (
                      <button
                        type="button"
                        onClick={() => onJoinBreakout(isHere ? null : room.id)}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                          isHere
                            ? 'bg-slate-700 text-slate-200'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        {isHere ? 'Leave' : 'Join'}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {room.participantUids.map((uid) => {
                      const person = participants.find((p) => p.uid === uid);
                      return (
                        <span
                          key={uid}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-[#131A26] text-slate-300 border border-slate-700/80"
                        >
                          {person?.name || uid}
                        </span>
                      );
                    })}
                  </div>
                  {isHostOrCoHost && participants.length > 0 && (
                    <select
                      aria-label={`Assign participant to ${room.name}`}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) handleMoveParticipantRoom(e.target.value, room.id);
                      }}
                      className="w-full h-7 px-2 rounded-md bg-[#131A26] border border-slate-800 text-[10px] text-slate-300"
                    >
                      <option value="">+ Move participant into {room.name}</option>
                      {participants
                        .filter((p) => !room.participantUids.includes(p.uid))
                        .map((p) => (
                          <option key={p.uid} value={p.uid}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Notes & Agenda Tab */}
      {activeTab === 'notes' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 gap-3 overflow-y-auto">
          {meetingAgenda && (
            <div className="pb-2.5 border-b border-slate-800 space-y-1">
              <p className="text-[11px] font-semibold text-slate-400">Agenda</p>
              <p className="text-xs text-slate-200 leading-relaxed">{meetingAgenda}</p>
            </div>
          )}

          <div className="space-y-1.5 flex-1 flex flex-col min-h-[140px]">
            <label htmlFor="meeting-live-notes" className="text-[11px] font-semibold text-slate-400">
              Shared meeting notes
            </label>
            <textarea
              id="meeting-live-notes"
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Capture key decisions, blockers, and follow-ups..."
              maxLength={3000}
              className="flex-1 w-full p-2.5 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5 shrink-0">
            <label htmlFor="meeting-action-items" className="text-[11px] font-semibold text-slate-400">
              Action items (semicolon-separated)
            </label>
            <textarea
              id="meeting-action-items"
              rows={2}
              value={actionsDraft}
              onChange={(e) => setActionsDraft(e.target.value)}
              placeholder="Finalize deck; Send client invoice"
              className="w-full p-2.5 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-blue-500"
            />
          </div>

          {notesSavedNotice && (
            <p className="text-xs text-emerald-400 font-medium">{notesSavedNotice}</p>
          )}

          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSaveNotesClick(false)}
              className="w-full h-9 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Sync notes to room
            </button>
            {canPostNotesToChannel && (
              <button
                type="button"
                onClick={() => handleSaveNotesClick(true)}
                className="w-full h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Save &amp; post summary to channel
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
