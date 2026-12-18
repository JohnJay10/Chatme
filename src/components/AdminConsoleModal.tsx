import { useState } from 'react';
import { BarChart3, Shield, Trash2, Users, X } from 'lucide-react';
import {
  canDeleteMessageUnderCompliance,
  isMemberAccessActive,
  type ChannelMessage,
  type Workspace,
  type WorkspaceMember,
  type WorkspaceRole,
} from '../lib/enterpriseLogic';

interface AdminConsoleModalProps {
  isOpen: boolean;
  workspace: Workspace | null;
  members: WorkspaceMember[];
  channelMessages: Record<string, ChannelMessage[]>;
  taskCount: number;
  approvalPendingCount: number;
  documentCount: number;
  onChangeMemberRole: (uid: string, role: WorkspaceRole) => void;
  onExtendGuestExpiry: (uid: string, days: number) => void;
  onExpireGuestNow: (uid: string) => void;
  onModerateDeleteMessage: (channelId: string, messageId: string) => { ok: boolean; reason?: string };
  onClose: () => void;
}

export function AdminConsoleModal({
  isOpen,
  workspace,
  members,
  channelMessages,
  taskCount,
  approvalPendingCount,
  documentCount,
  onChangeMemberRole,
  onExtendGuestExpiry,
  onExpireGuestNow,
  onModerateDeleteMessage,
  onClose,
}: AdminConsoleModalProps) {
  const [modNotice, setModNotice] = useState<string | null>(null);

  if (!isOpen || !workspace) return null;

  const allChannelMsgs = Object.values(channelMessages)
    .flat()
    .filter((m) => !m.deletedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const activeMembersCount = members.filter((m) => isMemberAccessActive(m)).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workspace Admin Console"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0E4DA4]" />
              Admin Console · {workspace.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              User management, RBAC roles, guest expiration, usage analytics, and content moderation
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Console"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Usage Analytics */}
          <section aria-label="Workspace usage analytics" className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#0E4DA4]" />
              Usage Analytics
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-3">
                <p className="text-[11px] text-slate-500">Active Members</p>
                <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {activeMembersCount} / {members.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-3">
                <p className="text-[11px] text-slate-500">Channel Posts</p>
                <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {allChannelMsgs.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-3">
                <p className="text-[11px] text-slate-500">Tasks Tracked</p>
                <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {taskCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-3">
                <p className="text-[11px] text-slate-500">Docs · Approvals</p>
                <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {documentCount} · {approvalPendingCount}
                </p>
              </div>
            </div>
          </section>

          {/* Roles & Guest Expiration */}
          <section aria-label="Member roles and guest expiry" className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#0E4DA4]" />
              Users, Roles &amp; Guest Access Expiration
            </h4>
            {members.length === 0 ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-2xl p-4">
                No workspace members yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {members.map((m) => {
                  const active = isMemberAccessActive(m);
                  return (
                    <div key={m.uid} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{m.displayName}</p>
                        <p className="text-xs text-slate-500 truncate tabular-nums">
                          {m.email || m.phone || 'Workspace member'} · {active ? 'Active' : 'Expired'}
                          {m.role === 'guest' && m.expiresAt && ` · Expires ${new Date(m.expiresAt).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <select
                          aria-label={`Role for ${m.displayName}`}
                          value={m.role}
                          onChange={(e) => onChangeMemberRole(m.uid, e.target.value as WorkspaceRole)}
                          className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                        >
                          <option value="owner">Owner</option>
                          <option value="admin">Admin</option>
                          <option value="moderator">Moderator</option>
                          <option value="member">Member</option>
                          <option value="guest">Guest</option>
                        </select>

                        {m.role === 'guest' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onExtendGuestExpiry(m.uid, 7)}
                              className="h-9 px-2.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold cursor-pointer"
                            >
                              +7d
                            </button>
                            <button
                              type="button"
                              onClick={() => onExpireGuestNow(m.uid)}
                              className="h-9 px-2.5 rounded-xl border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              Expire Now
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Moderation Queue */}
          <section aria-label="Content moderation" className="space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800">Content Moderation</h4>
            {modNotice && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {modNotice}
              </p>
            )}
            {allChannelMsgs.length === 0 ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-2xl p-4">
                No channel posts to moderate yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl max-h-56 overflow-y-auto">
                {allChannelMsgs.slice(0, 12).map((msg) => (
                  <div key={msg.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {msg.senderName} · <span className="text-slate-500">#{msg.channelId.replace(/^ch_/, '')}</span>
                      </p>
                      <p className="text-xs text-slate-600 truncate">{msg.body}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const check = canDeleteMessageUnderCompliance(workspace);
                        if (!check.allowed) {
                          setModNotice(check.reason || 'Legal Hold prevents deletion.');
                          return;
                        }
                        const res = onModerateDeleteMessage(msg.channelId, msg.id);
                        if (!res.ok && res.reason) setModNotice(res.reason);
                      }}
                      aria-label={`Moderate delete message from ${msg.senderName}`}
                      className="min-h-[34px] px-2.5 rounded-lg text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
