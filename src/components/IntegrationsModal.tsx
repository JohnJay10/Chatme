import { useState, type FormEvent } from 'react';
import { Bot, Check, Copy, Key, Link2, RefreshCw, Send, Webhook, X } from 'lucide-react';
import {
  generateScopedApiKeyMaterial,
  type ExternalIntegration,
  type ExternalToolProvider,
  type ScopedApiKey,
  type ScopedApiKeyScope,
  type WebhookSubscription,
} from '../lib/enterpriseLogic';

type IntegrationTab = 'keys' | 'webhooks' | 'connectors';

interface IntegrationsModalProps {
  isOpen: boolean;
  workspaceId: string;
  apiKeys: ScopedApiKey[];
  webhooks: WebhookSubscription[];
  integrations: ExternalIntegration[];
  authToken?: string | null;
  onCreateApiKey: (record: ScopedApiKey) => void;
  onRevokeApiKey: (keyId: string) => void;
  onCreateWebhook: (sub: {
    name: string;
    url: string;
    events: WebhookSubscription['events'];
  }) => void;
  onUpdateWebhookStatus: (webhookId: string, statusText: string) => void;
  onToggleConnector: (provider: ExternalToolProvider) => void;
  onSyncConnector: (provider: ExternalToolProvider) => void;
  onClose: () => void;
}

const ALL_SCOPES: ScopedApiKeyScope[] = [
  'read:messages',
  'write:messages',
  'read:tasks',
  'manage:webhooks',
];

export function IntegrationsModal({
  isOpen,
  workspaceId,
  apiKeys,
  webhooks,
  integrations,
  authToken,
  onCreateApiKey,
  onRevokeApiKey,
  onCreateWebhook,
  onUpdateWebhookStatus,
  onToggleConnector,
  onSyncConnector,
  onClose,
}: IntegrationsModalProps) {
  const [tab, setTab] = useState<IntegrationTab>('keys');
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<ScopedApiKeyScope[]>([
    'read:messages',
    'read:tasks',
  ]);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);

  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');
  const [whFeedback, setWhFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleScope = (scope: ScopedApiKeyScope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  };

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || selectedScopes.length === 0) return;
    const { rawSecret, keyRecord } = await generateScopedApiKeyMaterial(
      workspaceId,
      keyName.trim(),
      selectedScopes,
    );
    onCreateApiKey(keyRecord);
    setRevealedSecret(rawSecret);
    setKeyName('');
  };

  const handleTestPublicApi = async () => {
    setApiTestResult('Calling GET /api/v1/workspaces...');
    try {
      const res = await fetch('/api/v1/workspaces', {
        headers: {
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : { 'x-chatme-demo': '1' }),
        },
      });
      const json = await res.json();
      setApiTestResult(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    } catch (err) {
      setApiTestResult(err instanceof Error ? err.message : 'Request failed.');
    }
  };

  const handleCreateWebhook = (e: FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whUrl.trim()) return;
    onCreateWebhook({
      name: whName.trim(),
      url: whUrl.trim(),
      events: ['message.created', 'task.created', 'approval.updated'],
    });
    setWhName('');
    setWhUrl('');
    setWhFeedback(null);
  };

  const handleTestWebhook = async (wh: WebhookSubscription) => {
    setWhFeedback(`Dispatching signed test event to ${wh.url}...`);
    try {
      const res = await fetch('/api/v1/webhooks/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : { 'x-chatme-demo': '1' }),
        },
        body: JSON.stringify({
          url: wh.url,
          event: 'task.created',
          payload: { workspaceId, test: true },
        }),
      });
      const data = (await res.json()) as { error?: string; status?: number; signaturePreview?: string };
      if (!res.ok) {
        const msg = data.error || `Blocked (${res.status})`;
        setWhFeedback(msg);
        onUpdateWebhookStatus(wh.id, `Blocked: ${msg}`);
      } else {
        const msg = `Signed ${data.signaturePreview || ''} · Upstream HTTP ${data.status ?? 200}`;
        setWhFeedback(msg);
        onUpdateWebhookStatus(wh.id, msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dispatch error';
      setWhFeedback(msg);
      onUpdateWebhookStatus(wh.id, msg);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="API Keys, Webhooks, Bots & Integrations"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#0E4DA4]" />
              Integrations, Public API &amp; Bots
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Scoped API keys, outgoing webhooks, slash-command bots, and connected productivity tools
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Integrations"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(
            [
              { id: 'keys', label: 'Public API & Scoped Keys' },
              { id: 'webhooks', label: 'Outgoing Webhooks' },
              { id: 'connectors', label: 'Bots & External Tools' },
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
          {tab === 'keys' && (
            <div className="space-y-4">
              <form onSubmit={handleCreateKey} className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Generate Scoped API Key
                </h4>
                <input
                  type="text"
                  required
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="Key name (e.g., CI Release Bot)"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
                <div className="flex flex-wrap gap-2">
                  {ALL_SCOPES.map((scope) => {
                    const active = selectedScopes.includes(scope);
                    return (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => toggleScope(scope)}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono cursor-pointer border ${
                          active
                            ? 'bg-[#0E4DA4] text-white border-[#0E4DA4]'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {scope}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                  >
                    Create API Key
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestPublicApi()}
                    className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-[#0E4DA4] text-xs font-semibold hover:bg-[#EBF2FC] cursor-pointer"
                  >
                    Test GET /api/v1/workspaces
                  </button>
                </div>
              </form>

              {revealedSecret && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-900">Copy key now (shown once):</p>
                    <p className="font-mono text-xs text-emerald-800 break-all">{revealedSecret}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(revealedSecret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 2000);
                    }}
                    className="h-9 px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedSecret ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}

              {apiTestResult && (
                <pre className="rounded-xl bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto font-mono">
                  {apiTestResult}
                </pre>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {apiKeys.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No scoped API keys generated yet.</p>
                ) : (
                  apiKeys.map((k) => (
                    <div key={k.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{k.name}</p>
                        <p className="text-xs text-slate-500 font-mono truncate">
                          {k.prefix}•••• · {k.scopes.join(', ')} · {k.revoked ? 'Revoked' : 'Active'}
                        </p>
                      </div>
                      {!k.revoked && (
                        <button
                          type="button"
                          onClick={() => onRevokeApiKey(k.id)}
                          className="h-9 px-3 rounded-xl border border-red-200 text-red-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'webhooks' && (
            <div className="space-y-4">
              <form onSubmit={handleCreateWebhook} className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-800">Add Outgoing Webhook (HMAC-SHA256 Signed)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={whName}
                    onChange={(e) => setWhName(e.target.value)}
                    placeholder="Webhook label"
                    className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                  />
                  <input
                    type="url"
                    required
                    value={whUrl}
                    onChange={(e) => setWhUrl(e.target.value)}
                    placeholder="https://hooks.yourdomain.com/chatme"
                    className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Save Webhook
                </button>
              </form>

              {whFeedback && (
                <div className="rounded-xl bg-[#EBF2FC] border border-[#0E4DA4]/20 px-3.5 py-2.5 text-xs text-[#0E4DA4]">
                  {whFeedback}
                </div>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {webhooks.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No outgoing webhooks added yet.</p>
                ) : (
                  webhooks.map((wh) => (
                    <div key={wh.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{wh.name}</p>
                        <p className="text-xs text-slate-500 truncate">{wh.url}</p>
                        <p className="text-[11px] text-slate-500">
                          Events: {wh.events.join(', ')}
                          {wh.lastDeliveryStatus && ` · ${wh.lastDeliveryStatus}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleTestWebhook(wh)}
                        className="h-9 px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Test Dispatch
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'connectors' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-[#0E4DA4]" />
                  Interactive Bot Slash Commands
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed font-mono">
                  /task [title] · /approve [subject] · /remind [condition] · /meet [title] · /summary · /help
                </p>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                {integrations.map((tool) => (
                  <div key={tool.provider} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{tool.label}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {tool.connected
                          ? `Connected (${tool.accountLabel || 'Workspace'}) · ${tool.targetResource}`
                          : `Not connected · ${tool.targetResource}`}
                      </p>
                      {tool.lastSyncedAt && (
                        <p className="text-[11px] text-[#0E4DA4] tabular-nums">
                          Last synced: {new Date(tool.lastSyncedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {tool.connected && (
                        <button
                          type="button"
                          onClick={() => onSyncConnector(tool.provider)}
                          className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-[#0E4DA4] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Sync
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleConnector(tool.provider)}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          tool.connected
                            ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            : 'bg-[#0E4DA4] text-white hover:bg-[#093575]'
                        }`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        {tool.connected ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
