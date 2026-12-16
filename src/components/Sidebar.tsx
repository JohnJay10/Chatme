import { useState, type FormEvent } from 'react';
import {
  Bell,
  LogOut,
  MessageSquare,
  Search,
  Smartphone,
  User,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ChatMeLogo } from './ChatMeLogo';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';
import {
  formatPresenceText,
  formatTimeShort,
  type ContactItem,
  type ConversationSummary,
  type UserProfile,
} from '../lib/chatLogic';

export type SidebarTab = 'chats' | 'contacts' | 'profile';

interface SidebarProps {
  user: UserProfile;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  conversations: ConversationSummary[];
  contacts: ContactItem[];
  activeConversationId: string | null;
  onSelectConversation: (convId: string) => void;
  onStartChatWithContact: (contact: ContactItem) => void;
  onSyncContactEmail: (email: string) => Promise<{ ok: boolean; message: string }>;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  isOfflineSimulated: boolean;
  onToggleOffline: () => void;
  outboxCount: number;
  pushEnabled: boolean;
  onTogglePush: () => Promise<void>;
  onOpenMobileModal: () => void;
  onSignOut: () => void;
  isDemoMode: boolean;
}

export function Sidebar({
  user,
  activeTab,
  onChangeTab,
  conversations,
  contacts,
  activeConversationId,
  onSelectConversation,
  onStartChatWithContact,
  onSyncContactEmail,
  onSaveProfile,
  isOfflineSimulated,
  onToggleOffline,
  outboxCount,
  pushEnabled,
  onTogglePush,
  onOpenMobileModal,
  onSignOut,
  isDemoMode,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [syncEmail, setSyncEmail] = useState('');
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [displayName, setDisplayName] = useState(user.displayName);
  const [about, setAbout] = useState(user.about);
  const [privacyLastSeen, setPrivacyLastSeen] = useState(user.privacyLastSeen);
  const [privacyReadReceipts, setPrivacyReadReceipts] = useState(user.privacyReadReceipts);
  const [profileSaved, setProfileSaved] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const q = searchQuery.trim().toLowerCase();

  const filteredConversations = conversations.filter(
    (c) =>
      !q ||
      c.peerName.toLowerCase().includes(q) ||
      c.peerEmail.toLowerCase().includes(q) ||
      c.lastMessageText.toLowerCase().includes(q),
  );

  const filteredContacts = contacts.filter(
    (c) =>
      !q ||
      c.displayName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q),
  );

  const contactByUid = new Map(contacts.map((c) => [c.contactUid, c]));

  const handleSyncSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!syncEmail.trim()) return;
    setIsSyncing(true);
    setSyncFeedback(null);
    const res = await onSyncContactEmail(syncEmail);
    setSyncFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setSyncEmail('');
    setIsSyncing(false);
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setIsSavingProfile(true);
    setProfileSaved(false);
    await onSaveProfile({
      displayName: displayName.trim(),
      about: about.trim(),
      privacyLastSeen,
      privacyReadReceipts,
    });
    setIsSavingProfile(false);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  return (
    <aside
      className={`${
        activeConversationId ? 'hidden md:flex' : 'flex'
      } w-full md:w-[360px] lg:w-[390px] h-full flex-col bg-white border-r border-slate-200 shrink-0`}
    >
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <ChatMeLogo size={34} />

        <div className="flex items-center gap-1">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleOffline}
            aria-label={isOfflineSimulated ? 'Go back online' : 'Simulate offline mode'}
            title={isOfflineSimulated ? 'Offline mode active — click to reconnect' : 'Online — click to test offline queue'}
            className={`min-h-[40px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isOfflineSimulated
                ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA]'
            }`}
          >
            {isOfflineSimulated ? (
              <WifiOff className="w-4 h-4 shrink-0" />
            ) : (
              <Wifi className="w-4 h-4 shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {isOfflineSimulated ? 'Offline' : 'Online'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMobileModal}
            aria-label="Vercel and phone install guide"
            title="Vercel & Phone Install"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode / Outbox strip if offline or queued */}
      {(isOfflineSimulated || outboxCount > 0) && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
          <span>
            {isOfflineSimulated
              ? 'Offline mode: messages queue locally'
              : 'Reconnecting outbox...'}
          </span>
          {outboxCount > 0 && (
            <span className="font-semibold tabular-nums whitespace-nowrap">
              {outboxCount} queued
            </span>
          )}
        </div>
      )}

      {/* Search */}
      {activeTab !== 'profile' && (
        <div className="px-4 pt-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Search chats or contacts</span>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'chats' ? 'Search chats...' : 'Search Gmail contacts...'}
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#F5F8FC] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="px-4 py-2 border-b border-slate-100">
        <div
          role="tablist"
          aria-label="ChatMe navigation"
          className="grid grid-cols-3 gap-1 p-1 bg-[#F5F8FC] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chats'}
            onClick={() => onChangeTab('chats')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'chats'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'contacts'}
            onClick={() => onChangeTab('contacts')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'contacts'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Contacts
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => onChangeTab('profile')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'profile'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Profile
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'chats' && (
          <div className="divide-y divide-slate-100">
            {filteredConversations.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700 mb-1">No conversations yet</p>
                <p className="text-xs text-slate-500 mb-4">
                  Open Contacts to find a Gmail friend and start chatting.
                </p>
                <button
                  type="button"
                  onClick={() => onChangeTab('contacts')}
                  className="px-4 py-2 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] transition-colors cursor-pointer"
                >
                  Browse Contacts
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const peer = contactByUid.get(conv.peerUid);
                const isActive = conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer min-h-[68px] ${
                      isActive ? 'bg-[#EBF2FC]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <Avatar
                      name={conv.peerName}
                      photoUrl={conv.peerPhotoUrl}
                      online={peer?.online}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-slate-900 truncate">
                          {conv.peerName}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {formatTimeShort(conv.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-slate-600 truncate">
                          {conv.lastMessageText || 'Start a conversation'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#0E4DA4] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'contacts' && (
          <div className="p-4 space-y-4">
            <form
              onSubmit={handleSyncSubmit}
              className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5"
            >
              <label
                htmlFor="sync-gmail-input"
                className="block text-xs font-semibold text-slate-800"
              >
                Sync contact by Gmail address
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sync-gmail-input"
                  type="email"
                  value={syncEmail}
                  onChange={(e) => setSyncEmail(e.target.value)}
                  placeholder={isDemoMode ? 'Try ada.nwosu@gmail.com' : 'friend@gmail.com'}
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
                />
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="h-10 px-3.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {isSyncing ? 'Syncing' : 'Add'}
                </button>
              </div>
              {syncFeedback && (
                <p
                  className={`text-xs ${
                    syncFeedback.ok ? 'text-[#0E4DA4] font-medium' : 'text-red-700'
                  }`}
                >
                  {syncFeedback.text}
                </p>
              )}
            </form>

            <div className="divide-y divide-slate-100">
              {filteredContacts.map((contact) => (
                <button
                  key={contact.contactUid}
                  type="button"
                  onClick={() => onStartChatWithContact(contact)}
                  className="w-full py-3 px-2 flex items-center gap-3 text-left hover:bg-slate-50 rounded-xl transition-colors cursor-pointer min-h-[60px]"
                >
                  <Avatar
                    name={contact.displayName}
                    photoUrl={contact.photoUrl}
                    online={contact.online}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-display text-sm font-semibold text-slate-900 truncate">
                      {contact.displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {contact.about || contact.email}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#0E4DA4] shrink-0">
                    {formatPresenceText(contact.online, contact.lastSeenAt)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSubmit} className="p-5 space-y-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
              <Avatar name={displayName || user.displayName} photoUrl={user.photoUrl} size="lg" online />
              <div className="min-w-0">
                <p className="font-display font-bold text-slate-900 truncate">
                  {displayName || user.displayName}
                </p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                <p className="text-[11px] text-[#0E4DA4] mt-0.5">
                  {isDemoMode ? 'Demo Workspace' : 'Verified Google Account'}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={80}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label htmlFor="profile-about" className="block text-xs font-semibold text-slate-700 mb-1.5">
                About
              </label>
              <input
                id="profile-about"
                type="text"
                maxLength={160}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label htmlFor="privacy-lastseen" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Last Seen & Online Visibility
              </label>
              <select
                id="privacy-lastseen"
                value={privacyLastSeen}
                onChange={(e) =>
                  setPrivacyLastSeen(e.target.value as 'everyone' | 'contacts' | 'nobody')
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              >
                <option value="everyone">Everyone</option>
                <option value="contacts">My Contacts</option>
                <option value="nobody">Nobody</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="text-sm font-medium text-slate-800">Read Receipts</p>
                <p className="text-xs text-slate-500">Show BiroBlue double ticks when read</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privacyReadReceipts}
                aria-label="Toggle read receipts"
                onClick={() => setPrivacyReadReceipts((v) => !v)}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer ${
                  privacyReadReceipts ? 'bg-[#0E4DA4]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                    privacyReadReceipts ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-[#0E4DA4]" />
                <div>
                  <p className="text-sm font-medium text-slate-800">Push Notifications</p>
                  <p className="text-xs text-slate-500">
                    {pushEnabled ? 'Enabled for new messages' : 'Tap to allow browser/FCM alerts'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onTogglePush}
                className="px-3 py-1.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] cursor-pointer"
              >
                {pushEnabled ? 'Active' : 'Enable'}
              </button>
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="w-full h-11 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSavingProfile ? 'Saving...' : profileSaved ? 'Profile Saved' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>
    </aside>
  );
}
