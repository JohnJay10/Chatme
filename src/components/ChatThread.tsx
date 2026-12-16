import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, RefreshCw, Send, WifiOff } from 'lucide-react';
import { Avatar } from './Avatar';
import { ChatMeLogo } from './ChatMeLogo';
import { MessageTicks } from './MessageTicks';
import {
  formatPresenceText,
  formatTimeShort,
  type ChatMessage,
  type ContactItem,
  type ConversationSummary,
} from '../lib/chatLogic';

interface ChatThreadProps {
  currentUid: string;
  conversation: ConversationSummary | null;
  peerContact: ContactItem | null;
  messages: ChatMessage[];
  isPeerTyping: boolean;
  isOffline: boolean;
  outboxCountForChat: number;
  onBack: () => void;
  onSendMessage: (body: string) => Promise<void>;
  onTypingChange: (isTyping: boolean) => void;
  onFlushOutbox: () => void;
}

export function ChatThread({
  currentUid,
  conversation,
  peerContact,
  messages,
  isPeerTyping,
  isOffline,
  outboxCountForChat,
  onBack,
  onSendMessage,
  onTypingChange,
  onFlushOutbox,
}: ChatThreadProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation?.id, isPeerTyping]);

  if (!conversation) {
    return (
      <main className="hidden md:flex flex-1 flex-col items-center justify-center bg-[#F5F8FC] p-8 text-center">
        <div className="max-w-md space-y-4">
          <div className="flex justify-center">
            <ChatMeLogo size={56} showWordmark={false} />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            ChatMe Desktop & Mobile Sync
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Select a conversation on the left or sync a contact&apos;s Gmail address to start messaging with live ticks, typing indicators, and an offline-first queue.
          </p>
        </div>
      </main>
    );
  }

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onTypingChange(val.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (val.trim().length > 0) {
      typingTimerRef.current = setTimeout(() => {
        onTypingChange(false);
      }, 2200);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onTypingChange(false);
    await onSendMessage(text);
  };

  const statusText = isPeerTyping
    ? 'typing...'
    : formatPresenceText(
        peerContact?.online ?? false,
        peerContact?.lastSeenAt ?? null,
        'everyone',
      );

  return (
    <main className="flex-1 flex flex-col h-full bg-[#F5F8FC] min-w-0">
      {/* Chat Header */}
      <header className="h-16 px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="md:hidden min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <Avatar
            name={conversation.peerName}
            photoUrl={conversation.peerPhotoUrl}
            online={peerContact?.online}
          />

          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
              {conversation.peerName}
            </h2>
            <p
              className={`text-xs truncate ${
                isPeerTyping
                  ? 'text-[#0E4DA4] font-semibold'
                  : peerContact?.online
                  ? 'text-emerald-700 font-medium'
                  : 'text-slate-500'
              }`}
            >
              {statusText || conversation.peerEmail}
            </p>
          </div>
        </div>

        <span className="hidden sm:inline text-xs text-slate-400 truncate max-w-[200px]">
          {conversation.peerEmail}
        </span>
      </header>

      {/* Offline Queue Banner */}
      {(isOffline || outboxCountForChat > 0) && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900 shrink-0">
          <div className="flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isOffline
                ? `Offline — ${outboxCountForChat} message${outboxCountForChat === 1 ? '' : 's'} queued in local storage.`
                : `Flushing ${outboxCountForChat} queued message${outboxCountForChat === 1 ? '' : 's'}...`}
            </span>
          </div>
          {!isOffline && outboxCountForChat > 0 && (
            <button
              type="button"
              onClick={onFlushOutbox}
              className="inline-flex items-center gap-1 font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Retry now
            </button>
          )}
        </div>
      )}

      {/* Messages List */}
      <div
        data-testid="message-list"
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-2.5"
      >
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center py-12">
            <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 max-w-xs">
              <p className="text-sm font-semibold text-slate-800 mb-1">
                Say hello to {conversation.peerName}
              </p>
              <p className="text-xs text-slate-500">
                Messages are queued locally first so nothing is lost on unstable networks.
              </p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === currentUid;
            return (
              <div
                key={msg.clientMsgId}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 shadow-2xs ${
                    isMine
                      ? 'bg-[#EBF2FC] border border-[#0E4DA4]/20 text-slate-900 rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                  }`}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {msg.body}
                  </p>
                  <div className="mt-1 flex items-center justify-end gap-1.5">
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatTimeShort(msg.createdAt)}
                    </span>
                    {isMine && <MessageTicks status={msg.status} />}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isPeerTyping && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-xs font-medium text-[#0E4DA4]">
              {conversation.peerName} is typing...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-4 py-3 bg-white border-t border-slate-200 flex items-center gap-2.5 shrink-0"
      >
        <input
          type="text"
          aria-label="Message input"
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder="Type a message..."
          maxLength={4000}
          className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-[#F5F8FC] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!draft.trim()}
          className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#093575] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </main>
  );
}
