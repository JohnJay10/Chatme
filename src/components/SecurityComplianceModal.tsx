import { useState, type FormEvent } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { ConversationSummary } from '../lib/chatLogic';
import {
  buildNdpaExportPayload,
  type ApprovalRequest,
  type AuditLogEntry,
  type DeviceSession,
  type MeetingItem,
  type NdpaComplianceRequest,
  type Workspace,
  type WorkspaceTask,
} from '../lib/enterpriseLogic';

type SecurityTab = 'applock' | 'e2ee' | 'devices' | 'ndpa';

interface SecurityComplianceModalProps {
  isOpen: boolean;
  user: { uid: string; email: string; displayName: string; about: string };
  workspace: Workspace | null;
  conversations: ConversationSummary[];
  hiddenConversationIds: string[];
  hiddenVaultUnlocked: boolean;
  e2eeEnabledByConv: Record<string, boolean>;
  disappearingTtlByConv: Record<string, number>;
  myFingerprint: string;
  hasPinConfigured: boolean;
  biometricEnabled: boolean;
  devices: DeviceSession[];
  auditLogs: AuditLogEntry[];
  ndpaRequests: NdpaComplianceRequest[];
  tasks: WorkspaceTask[];
  approvals: ApprovalRequest[];
  meetings: MeetingItem[];
  totalMessageCount: number;
  onSetPin: (pin: string) => Promise<void>;
  onDisablePin: () => void;
  onToggleBiometric: () => void;
  onLockNow: () => void;
  onToggleHiddenVault: () => void;
  onToggleHideConversation: (convId: string) => void;
  onToggleE2eeForConv: (convId: string) => void;
  onSetConvDisappearingTtl: (convId: string, ttlSec: number) => void;
  onRevokeDevice: (deviceId: string) => void;
  onUpdateRetentionDays: (days: number) => void;
  onToggleLegalHold: () => void;
  onRecordNdpaExport: () => void;
  onSubmitNdpaDeletion: (reason: string) => void;
  onClose: () => void;
}

export function SecurityComplianceModal({
  isOpen,
  user,
  workspace,
  conversations,
  hiddenConversationIds,
  hiddenVaultUnlocked,
  e2eeEnabledByConv,
  disappearingTtlByConv,
  myFingerprint,
  hasPinConfigured,
  biometricEnabled,
  devices,
  auditLogs,
  ndpaRequests,
  tasks,
  approvals,
  meetings,
  totalMessageCount,
  onSetPin,
  onDisablePin,
  onToggleBiometric,
  onLockNow,
  onToggleHiddenVault,
  onToggleHideConversation,
  onToggleE2eeForConv,
  onSetConvDisappearingTtl,
  onRevokeDevice,
  onUpdateRetentionDays,
  onToggleLegalHold,
  onRecordNdpaExport,
  onSubmitNdpaDeletion,
  onClose,
}: SecurityComplianceModalProps) {
  const [tab, setTab] = useState<SecurityTab>('applock');
  const [pinDraft, setPinDraft] = useState('');
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [deletionReason, setDeletionReason] = useState('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const effectiveWorkspace: Workspace = workspace || {
    id: 'personal',
    name: 'Personal Account',
    description: '',
    ownerUid: user.uid,
    departments: [],
    teams: [],
    retentionDays: 365,
    legalHold: false,
    createdAt: new Date().toISOString(),
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinNotice(null);
    try {
      await onSetPin(pinDraft);
      setPinDraft('');
      setPinNotice('App Lock PIN saved with salted PBKDF2 protection.');
    } catch (err) {
      setPinNotice(err instanceof Error ? err.message : 'Enter a 4–8 digit numeric PIN.');
    }
  };

  const handleDownloadNdpaExport = () => {
    const json = buildNdpaExportPayload({
      user,
      workspace: effectiveWorkspace,
      tasks,
      approvals,
      meetings,
      auditLogs,
      messageCount: totalMessageCount,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chatme-ndpa-export-${user.uid}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onRecordNdpaExport();
    setExportNotice('NDPA personal data export downloaded and logged.');
  };

  const handleDeletionSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!deletionReason.trim()) return;
    onSubmitNdpaDeletion(deletionReason.trim());
    setDeletionReason('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Security, Privacy and NDPA Compliance"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0E4DA4]" />
              Security, Encryption &amp; NDPA Compliance
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              E2EE, App Lock, hidden chats, device sessions, retention, legal hold &amp; NDPA data rights
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Security & Compliance"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(
            [
              { id: 'applock', label: 'App Lock & Hidden' },
              { id: 'e2ee', label: 'E2EE & Timers' },
              { id: 'devices', label: 'Devices & Sessions' },
              { id: 'ndpa', label: 'Retention, Audit & NDPA' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-[#0E4DA4] text-white'
                  : 'bg-[#F5F8FC] text-slate-700 hover:bg-[#EBF2FC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'applock' && (
            <div className="space-y-5">
              <form onSubmit={handlePinSubmit} className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">App Lock PIN &amp; Biometrics</h4>
                    <p className="text-xs text-slate-600">
                      {hasPinConfigured ? 'PIN protection enabled' : 'Set a 4–8 digit PIN to lock ChatMe'}
                    </p>
                  </div>
                  {hasPinConfigured && (
                    <button
                      type="button"
                      onClick={onLockNow}
                      className="h-9 px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Lock App Now
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    aria-label="Set 4 to 8 digit App Lock PIN"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                    placeholder="Enter 4–8 digit PIN"
                    className="flex-1 h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                  />
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                  >
                    {hasPinConfigured ? 'Update PIN' : 'Enable PIN'}
                  </button>
                  {hasPinConfigured && (
                    <button
                      type="button"
                      onClick={onDisablePin}
                      className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Disable
                    </button>
                  )}
                </div>
                {pinNotice && <p className="text-xs font-medium text-[#0E4DA4]">{pinNotice}</p>}

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                  <span className="text-xs font-medium text-slate-700">Allow Biometric / Passkey Unlock</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={biometricEnabled}
                    aria-label="Toggle biometric unlock"
                    onClick={onToggleBiometric}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                      biometricEnabled ? 'bg-[#0E4DA4]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        biometricEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </form>

              <section aria-label="Hidden chats vault" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Hidden Chats Vault</h4>
                    <p className="text-xs text-slate-500">
                      Hide sensitive 1-to-1 chats from the main Chats list
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleHiddenVault}
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0E4DA4] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {hiddenVaultUnlocked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {hiddenVaultUnlocked ? 'Hide Vault' : `Show Hidden (${hiddenConversationIds.length})`}
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                  {conversations.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">
                      No direct conversations yet. Start a chat in Chats or People first.
                    </p>
                  ) : (
                    conversations.map((conv) => {
                      const isHidden = hiddenConversationIds.includes(conv.id);
                      return (
                        <div key={conv.id} className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{conv.peerName}</p>
                            <p className="text-xs text-slate-500">
                              {isHidden ? 'Hidden from main chat list' : 'Visible in Chats'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleHideConversation(conv.id)}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                              isHidden
                                ? 'bg-[#0E4DA4] text-white'
                                : 'bg-[#F5F8FC] text-slate-700 hover:bg-[#EBF2FC]'
                            }`}
                          >
                            {isHidden ? 'Unhide' : 'Hide Chat'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === 'e2ee' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0E4DA4]">
                  <KeyRound className="w-4 h-4" />
                  Your ECDH P-256 Identity Key Fingerprint
                </div>
                <p className="font-mono text-xs text-slate-800 tracking-wider">
                  {myFingerprint || 'Generating Web Crypto P-256 keypair...'}
                </p>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {conversations.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">
                    No direct conversations yet. Start a chat in Chats or People to toggle per-chat E2EE or timers.
                  </p>
                ) : (
                  conversations.map((conv) => {
                    const e2eeOn = Boolean(e2eeEnabledByConv[conv.id]);
                    const ttl = disappearingTtlByConv[conv.id] || 0;
                    return (
                      <div key={conv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{conv.peerName}</p>
                          <p className="text-xs text-slate-500">
                            {e2eeOn ? 'AES-GCM-256 End-to-End Encrypted' : 'Standard TLS transport'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                            <Timer className="w-3.5 h-3.5 text-[#0E4DA4]" />
                            <select
                              aria-label={`Disappearing timer for ${conv.peerName}`}
                              value={ttl}
                              onChange={(e) => onSetConvDisappearingTtl(conv.id, Number(e.target.value))}
                              className="h-9 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                            >
                              <option value={0}>Disappearing: Off</option>
                              <option value={300}>5 minutes</option>
                              <option value={3600}>1 hour</option>
                              <option value={86400}>24 hours</option>
                              <option value={604800}>7 days</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            onClick={() => onToggleE2eeForConv(conv.id)}
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                              e2eeOn
                                ? 'bg-[#0E4DA4] text-white'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-[#EBF2FC]'
                            }`}
                          >
                            {e2eeOn ? 'E2EE On' : 'Enable E2EE'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'devices' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Active signed-in sessions across Web and Mobile. Log out any unrecognized device remotely.
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {devices.map((dev) => (
                  <div key={dev.deviceId} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {dev.deviceName}
                          {dev.current && ' · This device'}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {dev.platform} · {dev.locationLabel} ·{' '}
                          {dev.revoked ? 'Signed out remotely' : new Date(dev.lastActiveAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {!dev.current && !dev.revoked && (
                      <button
                        type="button"
                        onClick={() => onRevokeDevice(dev.deviceId)}
                        className="min-h-[36px] px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 cursor-pointer shrink-0"
                      >
                        Log Out Device
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'ndpa' && (
            <div className="space-y-5">
              {workspace ? (
                <section aria-label="Retention and legal hold" className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Retention Policy &amp; Legal Hold</h4>
                      <p className="text-xs text-slate-600">
                        Legal Hold blocks all message and document deletions across {workspace.name}.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={workspace.legalHold}
                      aria-label="Toggle Legal Hold"
                      onClick={onToggleLegalHold}
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        workspace.legalHold ? 'bg-amber-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                          workspace.legalHold ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {workspace.legalHold && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      Legal Hold Active — deletion of messages and shared documents is strictly prevented.
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label htmlFor="retention-days-select" className="text-xs font-semibold text-slate-700">
                      Workspace Message Retention Period
                    </label>
                    <select
                      id="retention-days-select"
                      value={workspace.retentionDays}
                      onChange={(e) => onUpdateRetentionDays(Number(e.target.value))}
                      className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                    >
                      <option value={30}>30 days</option>
                      <option value={90}>90 days</option>
                      <option value={365}>365 days (1 year)</option>
                      <option value={730}>730 days (2 years)</option>
                      <option value={0}>Unlimited retention</option>
                    </select>
                  </div>
                </section>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F5F8FC] p-4 text-xs text-slate-600">
                  Create a team workspace in Teams to configure organization retention policies and Legal Hold.
                </div>
              )}

              {/* Nigeria NDPA Data Export & Deletion */}
              <section aria-label="Nigeria Data Protection Act requests" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Data Export &amp; Deletion (Nigeria NDPA)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Exercise data portability and erasure rights under Nigeria&apos;s Data Protection Act.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadNdpaExport}
                    className="h-9 px-3.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download NDPA Export (.json)
                  </button>
                </div>
                {exportNotice && <p className="text-xs text-[#0E4DA4] font-medium">{exportNotice}</p>}

                <form onSubmit={handleDeletionSubmit} className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    required
                    value={deletionReason}
                    onChange={(e) => setDeletionReason(e.target.value)}
                    placeholder="Reason for NDPA data deletion request..."
                    className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Request Deletion
                  </button>
                </form>

                {ndpaRequests.length > 0 && (
                  <div className="space-y-1 pt-2">
                    {ndpaRequests.map((req) => (
                      <p key={req.id} className="text-xs text-slate-600 tabular-nums">
                        <span className="font-semibold uppercase text-slate-800">{req.type}</span> ·{' '}
                        <span className="capitalize">{req.status}</span> · {new Date(req.createdAt).toLocaleString()}
                        {req.reason && ` — ${req.reason}`}
                      </p>
                    ))}
                  </div>
                )}
              </section>

              {/* Audit Logs */}
              <section aria-label="Workspace audit logs" className="space-y-2">
                <h4 className="text-xs font-bold text-slate-800">
                  Audit Logs ({auditLogs.length})
                </h4>
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {auditLogs.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">No audit events recorded yet.</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="px-3.5 py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {log.actorName} · <span className="font-mono text-[#0E4DA4]">{log.action}</span>
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5">
                          {log.targetLabel} — {log.details}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
