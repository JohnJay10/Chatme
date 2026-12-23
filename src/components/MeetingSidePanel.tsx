import { useMemo, useRef, useState, useEffect, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  FileText,
  Hand,
  Lock,
  MessageSquare,
  MicOff,
  Monitor,
  Pin,
  Plus,
  Search,
  Send,
  Shield,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  VideoOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import {
  formatMeetingTranscriptText,
  formatPeerConnectionLabel,
} from '../lib/meetingMesh';
import type {
  MeetingChatMessage,
  MeetingRoomLiveState,
} from '../lib/enterpriseLogic';

export type MeetingSideTab = 'people' | 'chat' | 'polls' | 'notes';

export interface MeetingRosterPerson {
  uid: string;
  name: string;
  role: string;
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
  peerStates?: Record<string, RTCPeerConnectionState>;
  unreadChatCount: number;
  onSendChat: (body: string) => void;
  onCreatePoll?: (question: string, options: string[]) => void;
  onVotePoll?: (pollId: string, optionId: string) => void;
  onMuteAll: () => void;
  onToggleLock: () => void;
  onToggleWaitingRoom: () => void;
  onAdmitUser: (uid: string) => void;
  onAdmitAll: () => void;
  onRemoveUser: (uid: string) => void;
  onToggleCoHost: (uid: string) => void;
  onSaveNotes: (notes: string, actionItems: string[], postToChannel: boolean) => void;
  canPostNotesToChannel: boolean;
  linkedMeetingNotes?: string;
  linkedMeetingActionItems?: string[];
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
  peerStates = {},
  unreadChatCount,
  onSendChat,
  onCreatePoll,
  onVotePoll,
  onMuteAll,
  onToggleLock,
  onToggleWaitingRoom,
  onAdmitUser,
  onAdmitAll,
  onRemoveUser,
  onToggleCoHost,
  onSaveNotes,
  canPostNotesToChannel,
  linkedMeetingNotes,
  linkedMeetingActionItems,
}: MeetingSidePanelProps) {
  const [search, setSearch] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [notesDraft, setNotesDraft] = useState(roomState.notes || linkedMeetingNotes || '');
  const [actionsDraft, setActionsDraft] = useState(
    (roomState.actionItems.length > 0 ? roomState.actionItems : linkedMeetingActionItems || []).join('; '),
  );
  const [notesSavedNotice, setNotesSavedNotice] = useState<string | null>(null);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');
  const [showPollForm, setShowPollForm] = useState(false);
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
    onSendChat(trimmed);
    setChatDraft('');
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

  const handleCreatePollSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = pollQuestion.trim();
    const opts = [pollOpt1, pollOpt2, pollOpt3].map((o) => o.trim()).filter(Boolean);
    if (!q || opts.length < 2 || !onCreatePoll) return;
    onCreatePoll(q, opts);
    setPollQuestion('');
    setPollOpt1('');
    setPollOpt2('');
    setPollOpt3('');
    setShowPollForm(false);
  };

  const handleDownloadTranscript = () => {
    const items = actionsDraft
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    const text = formatMeetingTranscriptText({
      title: meetingTitle,
      meetingCode,
      agenda: meetingAgenda,
      notes: notesDraft,
      actionItems: items,
      participants: participants.map((p) => p.name),
      polls: roomState.polls,
      chat: roomState.chat,
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chatme-notes-${meetingCode}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setNotesSavedNotice('Downloaded transcript (.txt)');
    setTimeout(() => setNotesSavedNotice(null), 2400);
  };

  return (
    <aside
      aria-label="Meeting side panel"
      className="w-full lg:w-[356px] h-[380px] lg:h-full bg-[#131A26] border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col shrink-0 overflow-hidden"
    >
      {/* Tabs header */}
      <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-0.5 p-1 bg-[#0B1018] rounded-lg flex-1 min-w-0">
          {(
            [
              { id: 'people', label: 'People', icon: Users, count: participants.length },
              { id: 'chat', label: 'Chat', icon: MessageSquare, count: unreadChatCount },
              { id: 'polls', label: 'Polls', icon: BarChart3, count: roomState.polls.length },
              { id: 'notes', label: 'Notes', icon: FileText, count: 0 },
            ] as const
          ).map(({ id, label, icon: Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`flex-1 h-8 px-1.5 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-[#1C2536] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
                {count > 0 && (
                  <span
                    className={`text-[10px] tabular-nums ${
                      id === 'chat' ? 'text-blue-400 font-bold' : 'text-slate-400'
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
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="w-full h-9 px-3 rounded-lg bg-[#1C2536] hover:bg-[#253147] text-slate-100 text-xs font-semibold inline-flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="truncate">
                {copiedLink ? 'Invite link copied' : `Copy invite link · ${meetingCode}`}
              </span>
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </button>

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
              <div className="grid grid-cols-3 gap-1.5">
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
                  onClick={onToggleLock}
                  className={`h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                    roomState.locked
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-[#1C2536] hover:bg-[#253147] text-slate-200'
                  }`}
                >
                  {roomState.locked ? (
                    <Lock className="w-3 h-3 shrink-0" />
                  ) : (
                    <Unlock className="w-3 h-3 shrink-0" />
                  )}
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
                  <Shield className="w-3 h-3 shrink-0" />
                  Lobby {roomState.waitingRoomEnabled ? 'on' : 'off'}
                </button>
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
              const media = roomState.mediaStates[p.uid];
              const connState = p.uid === currentUid ? undefined : peerStates[p.uid];
              const connLabel = connState ? formatPeerConnectionLabel(connState) : '';
              return (
                <div
                  key={p.uid}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-[#1C2536]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={p.name} size="sm" online />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {p.name}
                        {p.uid === currentUid ? ' (You)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate capitalize">
                        {isHost ? 'Host' : isCoHost ? 'Co-host' : p.role}
                        {media?.sharingScreen ? ' · Presenting' : ''}
                        {handRaised ? ' · Hand raised' : ''}
                        {connLabel ? ` · ${connLabel}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {media?.sharingScreen && (
                      <Monitor className="w-3.5 h-3.5 text-emerald-400 mr-0.5" aria-label="Presenting screen" />
                    )}
                    {media?.muted && (
                      <MicOff className="w-3.5 h-3.5 text-rose-400 mr-0.5" aria-label="Muted" />
                    )}
                    {media?.videoOff && (
                      <VideoOff className="w-3.5 h-3.5 text-slate-500 mr-0.5" aria-label="Camera off" />
                    )}
                    {handRaised && (
                      <Hand
                        className="w-3.5 h-3.5 text-amber-400 mr-0.5"
                        aria-label="Hand raised"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onPinUid(isPinned ? null : p.uid)}
                      aria-label={isPinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
                      className={`h-7 w-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                        isPinned
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    {isHostOrCoHost && p.uid !== hostUid && p.uid !== currentUid && (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleCoHost(p.uid)}
                          aria-label={isCoHost ? `Remove co-host ${p.name}` : `Make ${p.name} co-host`}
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
                          aria-label={`Remove ${p.name}`}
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
            Messages sent here sync live with everyone in {meetingTitle}.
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
                    <p className="text-xs text-slate-200 leading-relaxed break-words">
                      {msg.body}
                    </p>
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
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Send a message to everyone"
              maxLength={600}
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B1018] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!chatDraft.trim()}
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
        <div className="flex-1 min-h-0 flex flex-col p-3 gap-3 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <p className="text-xs font-semibold text-slate-200">Live room polls</p>
            {onCreatePoll && (
              <button
                type="button"
                onClick={() => setShowPollForm((v) => !v)}
                className="h-7 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {showPollForm ? 'Cancel' : 'New poll'}
              </button>
            )}
          </div>

          {showPollForm && onCreatePoll && (
            <form
              onSubmit={handleCreatePollSubmit}
              className="p-3 rounded-xl bg-[#0B1018] border border-slate-800 space-y-2 shrink-0"
            >
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a question..."
                maxLength={160}
                className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={pollOpt1}
                onChange={(e) => setPollOpt1(e.target.value)}
                placeholder="Option 1"
                maxLength={80}
                className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={pollOpt2}
                onChange={(e) => setPollOpt2(e.target.value)}
                placeholder="Option 2"
                maxLength={80}
                className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                value={pollOpt3}
                onChange={(e) => setPollOpt3(e.target.value)}
                placeholder="Option 3 (optional)"
                maxLength={80}
                className="w-full h-8 px-2.5 rounded-lg bg-[#131A26] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={!pollQuestion.trim() || !pollOpt1.trim() || !pollOpt2.trim()}
                className="w-full h-8 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold cursor-pointer"
              >
                Launch poll
              </button>
            </form>
          )}

          {roomState.polls.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <BarChart3 className="w-6 h-6 text-slate-600 mx-auto" />
              <p className="text-xs font-semibold text-slate-300">No polls launched yet</p>
              <p className="text-[11px] text-slate-500">
                Create a quick vote to gather instant feedback from everyone on the call.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {roomState.polls.map((poll) => {
                const totalVotes = Object.keys(poll.votes).length;
                const myChoice = poll.votes[currentUid];
                return (
                  <div
                    key={poll.id}
                    className="p-3 rounded-xl bg-[#0B1018] border border-slate-800 space-y-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-100">{poll.question}</p>
                      <p className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                        By {poll.createdByName} · {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {poll.options.map((opt) => {
                        const count = Object.values(poll.votes).filter((v) => v === opt.id).length;
                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                        const picked = myChoice === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onVotePoll?.(poll.id, opt.id)}
                            className={`relative w-full text-left rounded-lg overflow-hidden border px-2.5 py-2 cursor-pointer transition-colors ${
                              picked
                                ? 'border-blue-500 bg-blue-500/10'
                                : 'border-slate-800 bg-[#131A26] hover:border-slate-600'
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-blue-500/20 pointer-events-none transition-all"
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between gap-2 text-xs">
                              <span className="text-slate-100 font-medium truncate">{opt.text}</span>
                              <span className="text-[11px] text-slate-300 tabular-nums shrink-0">
                                {count} ({pct}%)
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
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
            <button
              type="button"
              onClick={handleDownloadTranscript}
              className="w-full h-9 rounded-lg bg-[#0B1018] hover:bg-[#1C2536] border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download notes &amp; transcript (.txt)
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
