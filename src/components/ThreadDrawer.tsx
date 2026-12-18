import { useState, type FormEvent } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { Avatar } from './Avatar';
import { formatTimeShort } from '../lib/chatLogic';
import type { ChannelMessage } from '../lib/enterpriseLogic';

interface ThreadDrawerProps {
  rootMessage: ChannelMessage | null;
  replies: ChannelMessage[];
  channelName: string;
  canPost: boolean;
  onClose: () => void;
  onSendReply: (parentMessageId: string, body: string) => void;
}

export function ThreadDrawer({
  rootMessage,
  replies,
  channelName,
  canPost,
  onClose,
  onSendReply,
}: ThreadDrawerProps) {
  const [replyText, setReplyText] = useState('');

  if (!rootMessage) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onSendReply(rootMessage.id, trimmed);
    setReplyText('');
  };

  return (
    <div
      role="dialog"
      aria-label="Message thread"
      className="fixed inset-0 z-50 md:static md:inset-auto md:z-auto md:w-[360px] lg:w-[400px] md:h-full bg-slate-900/40 md:bg-white flex flex-col justify-end md:justify-start md:border-l md:border-slate-200 shrink-0"
    >
      <div className="bg-white rounded-t-3xl md:rounded-none h-[82vh] md:h-full flex flex-col overflow-hidden animate-chatme-sheet-up md:animate-none">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#0E4DA4]" />
              Thread
            </h3>
            <p className="text-xs text-slate-500 truncate">
              #{channelName} · <span className="tabular-nums">{replies.length}</span> {replies.length === 1 ? 'reply' : 'replies'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close thread"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Root message */}
          <div className="rounded-2xl border border-[#0E4DA4]/20 bg-[#F5F8FC] p-3.5 space-y-2">
            <div className="flex items-center gap-2.5">
              <Avatar name={rootMessage.senderName} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {rootMessage.senderName}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                    {formatTimeShort(rootMessage.createdAt)}
                  </span>
                </div>
                {rootMessage.senderRole && (
                  <p className="text-[11px] text-slate-500 capitalize">{rootMessage.senderRole}</p>
                )}
              </div>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
              {rootMessage.body}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            {replies.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                No thread replies yet. Keep side discussions organized here.
              </p>
            ) : (
              replies.map((rep) => (
                <div key={rep.id} className="flex items-start gap-2.5">
                  <Avatar name={rep.senderName} size="sm" />
                  <div className="flex-1 min-w-0 rounded-xl bg-white border border-slate-200 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {rep.senderName}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatTimeShort(rep.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 mt-1 whitespace-pre-wrap">
                      {rep.body}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0 safe-pb">
          <input
            type="text"
            value={replyText}
            disabled={!canPost}
            onChange={(e) => setReplyText(e.target.value)}
            aria-label="Reply in thread"
            placeholder={canPost ? 'Reply in thread...' : 'Replies restricted in this channel'}
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#F5F8FC] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!canPost || !replyText.trim()}
            aria-label="Send thread reply"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0E4DA4] text-white flex items-center justify-center hover:bg-[#093575] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
