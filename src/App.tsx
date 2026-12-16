import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { ChatThread } from './components/ChatThread';
import { MobileApkModal } from './components/MobileApkModal';
import { ForwardModal } from './components/ForwardModal';
import {
  enqueueOutbox,
  formatMessagePreview,
  hashEmailForIndex,
  isValidGmailOrEmail,
  makeClientId,
  makeDirectConversationId,
  normalizeEmail,
  toggleReactionMap,
  upsertChatMessage,
  type ChatMessage,
  type ContactItem,
  type ContactRequestItem,
  type ConversationSummary,
  type DirectoryUser,
  type OutboxQueueItem,
  type ReplySnapshot,
  type UserProfile,
} from './lib/chatLogic';
import type { PreparedMediaPayload } from './lib/mediaCompression';
import { buildInitialDemoState, DEMO_DIRECTORY_CANDIDATES } from './lib/demoSeed';

const DEMO_STORAGE_KEY = 'chatme_demo_workspace_v2';
const OUTBOX_STORAGE_PREFIX = 'chatme_outbox_v2_';

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function getOrCreateDeviceId(): string {
  const key = 'chatme_web_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
    const created = makeClientId('webdev');
    localStorage.setItem(key, created);
    return created;
  } catch {
    return 'webdev_ephemeral';
  }
}

function ChatMeWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [discoverable, setDiscoverable] = useState(true);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [contactRequests, setContactRequests] = useState<ContactRequestItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [outboxQueue, setOutboxQueue] = useState<OutboxQueueItem[]>([]);

  const [activeTab, setActiveTab] = useState<SidebarTab>('chats');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [jumpToMessageId, setJumpToMessageId] = useState<string | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [typingByConv, setTypingByConv] = useState<Record<string, boolean>>({});
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  );
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const flushingRef = useRef(false);
  const lastTypingStateRef = useRef<boolean>(false);
  const attachmentCacheRef = useRef<Record<string, string>>({});
  const attachmentLoadingRef = useRef<Set<string>>(new Set());
  const syncedAcceptIdsRef = useRef<Set<string>>(new Set());
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const effectiveOffline = isOfflineSimulated || browserOffline;

  // Browser online/offline status
  useEffect(() => {
    const goOnline = () => setBrowserOffline(false);
    const goOffline = () => setBrowserOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        setIsDemoMode(false);
      }
    });
    return unsub;
  }, []);

  // Automated preview workspace (?autostart=1 only)
  useEffect(() => {
    if (!isDemoMode || fbUser) return;
    let seed = buildInitialDemoState();
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ReturnType<typeof buildInitialDemoState>;
        if (parsed?.user?.uid && Array.isArray(parsed.conversations)) {
          seed = {
            ...seed,
            ...parsed,
            directoryUsers: parsed.directoryUsers || seed.directoryUsers,
            contactRequests: parsed.contactRequests || seed.contactRequests,
          };
        }
      }
    } catch {
      // ignore
    }
    setUserProfile(seed.user);
    setContacts(seed.contacts);
    setDirectoryUsers(seed.directoryUsers);
    setContactRequests(seed.contactRequests);
    setConversations(seed.conversations);
    setMessagesByConv(seed.messagesByConv);
  }, [isDemoMode, fbUser]);

  useEffect(() => {
    if (!isDemoMode || fbUser || !userProfile) return;
    try {
      localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({
          user: userProfile,
          contacts,
          directoryUsers,
          contactRequests,
          conversations,
          messagesByConv,
        }),
      );
    } catch {
      // ignore
    }
  }, [isDemoMode, fbUser, userProfile, contacts, directoryUsers, contactRequests, conversations, messagesByConv]);

  // Persist Outbox queue locally
  useEffect(() => {
    if (!userProfile) return;
    try {
      localStorage.setItem(`${OUTBOX_STORAGE_PREFIX}${userProfile.uid}`, JSON.stringify(outboxQueue));
    } catch {
      // ignore
    }
  }, [userProfile, outboxQueue]);

  // Restore persisted outbox on user change
  useEffect(() => {
    if (!userProfile) return;
    try {
      const raw = localStorage.getItem(`${OUTBOX_STORAGE_PREFIX}${userProfile.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as OutboxQueueItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOutboxQueue(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, [userProfile?.uid]);

  // Verify Firebase session against /api/session & bootstrap Firestore profile + directory
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !fbUser.email) return;

    let cancelled = false;
    const uid = fbUser.uid;
    const email = normalizeEmail(fbUser.email);

    const bootstrapUser = async () => {
      try {
        const idToken = await fbUser.getIdToken();
        await fetch('/api/session', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        }).catch(() => undefined);

        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        const defaultName = fbUser.displayName?.trim() || email.split('@')[0] || 'ChatMe User';
        let activeName = defaultName.slice(0, 80);
        let activeAbout = 'Hey there! I am using ChatMe.';
        let activePhoto = (fbUser.photoURL || '').slice(0, 1024);

        if (!snap.exists()) {
          const newUser = {
            uid,
            email,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            privacyLastSeen: 'everyone' as const,
            privacyReadReceipts: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newUser);
          if (!cancelled) {
            setUserProfile({
              uid,
              email,
              displayName: newUser.displayName,
              about: newUser.about,
              photoUrl: newUser.photoUrl,
              privacyLastSeen: 'everyone',
              privacyReadReceipts: true,
            });
          }
        } else {
          const data = snap.data();
          activeName = String(data.displayName || defaultName).trim().slice(0, 80) || 'ChatMe User';
          activeAbout = String(data.about || '').slice(0, 160);
          activePhoto = String(data.photoUrl || '').slice(0, 1024);
          if (!cancelled) {
            setUserProfile({
              uid,
              email: String(data.email || email),
              displayName: activeName,
              about: activeAbout,
              photoUrl: activePhoto,
              privacyLastSeen: (data.privacyLastSeen as UserProfile['privacyLastSeen']) || 'everyone',
              privacyReadReceipts: Boolean(data.privacyReadReceipts ?? true),
            });
          }
        }

        // Sync non-PII public directory entry so registered users can discover & request each other
        const dirRef = doc(db, 'directory', uid);
        const dirSnap = await getDoc(dirRef);
        if (!dirSnap.exists()) {
          await setDoc(dirRef, {
            uid,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            discoverable: true,
            updatedAt: serverTimestamp(),
          });
          if (!cancelled) setDiscoverable(true);
        } else {
          const dirData = dirSnap.data();
          if (!cancelled) setDiscoverable(Boolean(dirData.discoverable ?? true));
        }

        const emailHash = await hashEmailForIndex(email);
        const idxRef = doc(db, 'emailIndex', emailHash);
        const idxSnap = await getDoc(idxRef);
        if (!idxSnap.exists()) {
          await setDoc(idxRef, {
            uid,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            updatedAt: serverTimestamp(),
          });
        }

        const devRef = doc(db, 'users', uid, 'devices', deviceId);
        const devSnap = await getDoc(devRef);
        if (!devSnap.exists()) {
          await setDoc(devRef, {
            deviceId,
            userId: uid,
            deviceName: 'ChatMe Web',
            platform: 'WEB',
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
        } else {
          await updateDoc(devRef, {
            deviceName: 'ChatMe Web',
            lastActiveAt: serverTimestamp(),
          });
        }

        const presRef = doc(db, 'presence', uid);
        const presSnap = await getDoc(presRef);
        if (!presSnap.exists()) {
          await setDoc(presRef, {
            uid,
            online: true,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(presRef, {
            online: true,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
    };

    void bootstrapUser();

    const handleVisibility = () => {
      if (!fbUser) return;
      const isVisible = document.visibilityState === 'visible';
      void updateDoc(doc(db, 'presence', uid), {
        online: isVisible,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authReady, fbUser, deviceId]);

  // Firestore real-time contacts, directory, contactRequests & conversations listeners
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;

    const contactsQuery = query(collection(db, 'users', uid, 'contacts'), limit(100));
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snapshot) => {
        const list: ContactItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            contactUid: String(data.contactUid),
            displayName: String(data.displayName || 'ChatMe Contact'),
            email: String(data.email || ''),
            about: String(data.about || ''),
            photoUrl: String(data.photoUrl || ''),
            online: false,
            lastSeenAt: null,
          };
        });
        setContacts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/contacts`),
    );

    const directoryQuery = query(
      collection(db, 'directory'),
      where('discoverable', '==', true),
      limit(100),
    );
    const unsubDirectory = onSnapshot(
      directoryQuery,
      (snapshot) => {
        const list: DirectoryUser[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid || d.id),
              displayName: String(data.displayName || 'ChatMe User'),
              about: String(data.about || ''),
              photoUrl: String(data.photoUrl || ''),
              discoverable: Boolean(data.discoverable ?? true),
              updatedAt: tsToIso(data.updatedAt),
            };
          })
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setDirectoryUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directory'),
    );

    const requestsQuery = query(
      collection(db, 'contactRequests'),
      where('participantIds', 'array-contains', uid),
      limit(100),
    );
    const unsubRequests = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const list: ContactRequestItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            participantIds: Array.isArray(data.participantIds) ? (data.participantIds as string[]) : [],
            fromUid: String(data.fromUid || ''),
            toUid: String(data.toUid || ''),
            fromName: String(data.fromName || 'ChatMe User'),
            fromAbout: String(data.fromAbout || ''),
            fromPhotoUrl: String(data.fromPhotoUrl || ''),
            toName: String(data.toName || 'ChatMe User'),
            toAbout: String(data.toAbout || ''),
            toPhotoUrl: String(data.toPhotoUrl || ''),
            status: (data.status as ContactRequestItem['status']) || 'PENDING',
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        setContactRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'contactRequests'),
    );

    const convQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', uid),
      limit(50),
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snapshot) => {
        const list: ConversationSummary[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            const participants = Array.isArray(data.participantIds)
              ? (data.participantIds as string[])
              : [];
            const peerUid = participants.find((p) => p !== uid) || uid;
            return {
              id: d.id,
              peerUid,
              peerName: peerUid,
              peerEmail: '',
              peerPhotoUrl: '',
              lastMessageText: String(data.lastMessageText || ''),
              lastMessageAt: tsToIso(data.lastMessageAt || data.updatedAt),
              lastMessageSenderId: String(data.lastMessageSenderId || ''),
              unreadCount: 0,
            };
          })
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
        setConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );

    return () => {
      unsubContacts();
      unsubDirectory();
      unsubRequests();
      unsubConvs();
    };
  }, [authReady, fbUser]);

  // Sync accepted contact requests into my private /users/{uid}/contacts automatically
  useEffect(() => {
    if (!fbUser || !fbUser.emailVerified) return;
    const myUid = fbUser.uid;
    const contactSet = new Set(contacts.map((c) => c.contactUid));

    for (const req of contactRequests) {
      if (req.status !== 'ACCEPTED') continue;
      const peerUid = req.fromUid === myUid ? req.toUid : req.fromUid;
      if (!peerUid || contactSet.has(peerUid) || syncedAcceptIdsRef.current.has(req.id)) {
        continue;
      }
      syncedAcceptIdsRef.current.add(req.id);
      const isPeerSender = req.fromUid === peerUid;
      const peerName = (isPeerSender ? req.fromName : req.toName).trim().slice(0, 80) || 'ChatMe Contact';
      const peerAbout = (isPeerSender ? req.fromAbout : req.toAbout).slice(0, 160);
      const peerPhoto = (isPeerSender ? req.fromPhotoUrl : req.toPhotoUrl).slice(0, 1024);

      void setDoc(doc(db, 'users', myUid, 'contacts', peerUid), {
        contactUid: peerUid,
        displayName: peerName,
        about: peerAbout,
        photoUrl: peerPhoto,
        addedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  }, [fbUser, contactRequests, contacts]);

  const activeConvPeerUid = useMemo(
    () => conversations.find((c) => c.id === activeConvId)?.peerUid || null,
    [conversations, activeConvId],
  );

  // Real-time messages, peer typing, and peer presence listeners for active conversation
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !activeConvId) return;

    const msgPath = `conversations/${activeConvId}/messages`;
    const msgQuery = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(150));
    const unsubMsgs = onSnapshot(
      msgQuery,
      (snapshot) => {
        const msgs: ChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          const attachmentId = data.attachmentId ? String(data.attachmentId) : undefined;
          const cachedDataUrl = attachmentId ? attachmentCacheRef.current[attachmentId] : undefined;
          return {
            id: d.id,
            clientMsgId: String(data.clientMsgId || d.id),
            conversationId: String(data.conversationId || activeConvId),
            senderId: String(data.senderId),
            senderDeviceId: String(data.senderDeviceId || 'web'),
            type: (data.type as ChatMessage['type']) || 'TEXT',
            body: String(data.body || ''),
            attachmentId,
            mediaName: data.mediaName ? String(data.mediaName) : undefined,
            mediaMime: data.mediaMime ? String(data.mediaMime) : undefined,
            mediaSize: typeof data.mediaSize === 'number' ? data.mediaSize : undefined,
            mediaOriginalSize:
              typeof data.mediaOriginalSize === 'number' ? data.mediaOriginalSize : undefined,
            mediaDurationSec:
              typeof data.mediaDurationSec === 'number' ? data.mediaDurationSec : undefined,
            mediaDataUrl: cachedDataUrl,
            replyTo: data.replyTo ? (data.replyTo as ReplySnapshot) : undefined,
            forwarded: Boolean(data.forwarded),
            reactions:
              data.reactions && typeof data.reactions === 'object'
                ? (data.reactions as Record<string, string>)
                : undefined,
            editedAt: data.editedAt ? tsToIso(data.editedAt) : undefined,
            deletedFor: Array.isArray(data.deletedFor)
              ? (data.deletedFor as string[])
              : undefined,
            deletedForEveryone: Boolean(data.deletedForEveryone),
            encryptionVersion: 0,
            status: (data.status as ChatMessage['status']) || 'SENT',
            createdAt: tsToIso(data.createdAt),
            deliveredAt: data.deliveredAt ? tsToIso(data.deliveredAt) : undefined,
            readAt: data.readAt ? tsToIso(data.readAt) : undefined,
          };
        });
        setMessagesByConv((prev) => ({ ...prev, [activeConvId]: msgs }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath),
    );

    let unsubTyping = () => {};
    let unsubPresence = () => {};

    if (activeConvPeerUid) {
      const typingPath = `conversations/${activeConvId}/typing/${activeConvPeerUid}`;
      unsubTyping = onSnapshot(
        doc(db, 'conversations', activeConvId, 'typing', activeConvPeerUid),
        (snap) => {
          const isTyping = snap.exists() ? Boolean(snap.data().isTyping) : false;
          setTypingByConv((prev) => ({ ...prev, [activeConvId]: isTyping }));
        },
        (err) => handleFirestoreError(err, OperationType.GET, typingPath),
      );

      const presPath = `presence/${activeConvPeerUid}`;
      unsubPresence = onSnapshot(
        doc(db, 'presence', activeConvPeerUid),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          setContacts((prev) =>
            prev.map((c) =>
              c.contactUid === activeConvPeerUid
                ? {
                    ...c,
                    online: Boolean(data.online),
                    lastSeenAt: tsToIso(data.lastSeenAt),
                  }
                : c,
            ),
          );
        },
        (err) => handleFirestoreError(err, OperationType.GET, presPath),
      );
    }

    return () => {
      unsubMsgs();
      unsubTyping();
      unsubPresence();
    };
  }, [authReady, fbUser, activeConvId, activeConvPeerUid]);

  // Mark incoming messages in active conversation as READ in Firestore
  useEffect(() => {
    if (!fbUser || !activeConvId || effectiveOffline) return;
    const msgs = messagesByConv[activeConvId] || [];
    const unreadFromPeer = msgs.filter(
      (m) => m.senderId !== fbUser.uid && m.status !== 'READ',
    );
    if (unreadFromPeer.length === 0) return;

    const markRead = async () => {
      for (const m of unreadFromPeer) {
        try {
          await updateDoc(doc(db, 'conversations', activeConvId, 'messages', m.id), {
            status: 'READ',
            deliveredAt: serverTimestamp(),
            readAt: serverTimestamp(),
          });
        } catch {
          // Ignore race if already updated
        }
      }
    };

    void markRead();
  }, [fbUser, activeConvId, messagesByConv, effectiveOffline]);

  const enrichedConversations = useMemo(() => {
    const contactByUid = new Map(contacts.map((c) => [c.contactUid, c]));
    const dirByUid = new Map(directoryUsers.map((d) => [d.uid, d]));
    return conversations.map((c) => {
      const peer = contactByUid.get(c.peerUid);
      if (peer) {
        return {
          ...c,
          peerName: peer.displayName,
          peerEmail: peer.email,
          peerPhotoUrl: peer.photoUrl,
        };
      }
      const dir = dirByUid.get(c.peerUid);
      if (dir) {
        return {
          ...c,
          peerName: dir.displayName,
          peerPhotoUrl: dir.photoUrl,
        };
      }
      return c;
    });
  }, [conversations, contacts, directoryUsers]);

  const activeConversation = useMemo(
    () => enrichedConversations.find((c) => c.id === activeConvId) || null,
    [enrichedConversations, activeConvId],
  );

  const activePeerContact = useMemo(() => {
    if (!activeConversation) return null;
    return contacts.find((c) => c.contactUid === activeConversation.peerUid) || null;
  }, [activeConversation, contacts]);

  // Lazy-hydrate write-once attachment blobs into memory cache
  const handleRequestHydrateAttachment = useCallback(
    async (conversationId: string, attachmentId: string) => {
      if (!fbUser || !attachmentId) return;
      if (attachmentCacheRef.current[attachmentId]) {
        const cached = attachmentCacheRef.current[attachmentId];
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).map((m) =>
            m.attachmentId === attachmentId ? { ...m, mediaDataUrl: cached } : m,
          ),
        }));
        return;
      }
      if (attachmentLoadingRef.current.has(attachmentId)) return;
      attachmentLoadingRef.current.add(attachmentId);
      try {
        const snap = await getDoc(
          doc(db, 'conversations', conversationId, 'attachments', attachmentId),
        );
        if (snap.exists()) {
          const dataUrl = String(snap.data().dataUrl || '');
          if (dataUrl) {
            attachmentCacheRef.current[attachmentId] = dataUrl;
            setMessagesByConv((prev) => ({
              ...prev,
              [conversationId]: (prev[conversationId] || []).map((m) =>
                m.attachmentId === attachmentId ? { ...m, mediaDataUrl: dataUrl } : m,
              ),
            }));
          }
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.GET,
          `conversations/${conversationId}/attachments/${attachmentId}`,
        );
      } finally {
        attachmentLoadingRef.current.delete(attachmentId);
      }
    },
    [fbUser],
  );

  // Sequential offline outbox flush to Firestore (including attachments)
  const flushOutbox = useCallback(async () => {
    if (effectiveOffline || flushingRef.current || outboxQueue.length === 0 || !userProfile) {
      return;
    }
    flushingRef.current = true;

    try {
      const queueSnapshot = [...outboxQueue];
      for (const item of queueSnapshot) {
        if (fbUser) {
          if (item.attachmentId && item.mediaDataUrl) {
            const attRef = doc(
              db,
              'conversations',
              item.conversationId,
              'attachments',
              item.attachmentId,
            );
            await setDoc(attRef, {
              id: item.attachmentId,
              conversationId: item.conversationId,
              senderId: userProfile.uid,
              mimeType: item.mediaMime || 'application/octet-stream',
              fileName: item.mediaName || 'attachment',
              dataUrl: item.mediaDataUrl,
              byteSize: Math.min(600000, item.mediaSize || item.mediaDataUrl.length),
              createdAt: serverTimestamp(),
            });
            attachmentCacheRef.current[item.attachmentId] = item.mediaDataUrl;
          }

          const msgPayload: Record<string, unknown> = {
            id: item.clientMsgId,
            clientMsgId: item.clientMsgId,
            conversationId: item.conversationId,
            senderId: userProfile.uid,
            senderDeviceId: deviceId,
            type: item.type,
            body: item.body,
            encryptionVersion: 0,
            status: 'SENT',
            createdAt: serverTimestamp(),
          };
          if (item.attachmentId) msgPayload.attachmentId = item.attachmentId;
          if (item.mediaName) msgPayload.mediaName = item.mediaName;
          if (item.mediaMime) msgPayload.mediaMime = item.mediaMime;
          if (typeof item.mediaSize === 'number') msgPayload.mediaSize = Math.round(item.mediaSize);
          if (typeof item.mediaOriginalSize === 'number') {
            msgPayload.mediaOriginalSize = Math.round(item.mediaOriginalSize);
          }
          if (typeof item.mediaDurationSec === 'number') {
            msgPayload.mediaDurationSec = item.mediaDurationSec;
          }
          if (item.replyTo) msgPayload.replyTo = item.replyTo;
          if (item.forwarded) msgPayload.forwarded = true;

          const msgRef = doc(
            db,
            'conversations',
            item.conversationId,
            'messages',
            item.clientMsgId,
          );
          await setDoc(msgRef, msgPayload);

          const previewText = formatMessagePreview({
            type: item.type,
            body: item.body,
            mediaName: item.mediaName,
            mediaDurationSec: item.mediaDurationSec,
          });
          await updateDoc(doc(db, 'conversations', item.conversationId), {
            lastMessageText: previewText.slice(0, 400),
            lastMessageSenderId: userProfile.uid,
            lastMessageAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await new Promise((r) => setTimeout(r, 150));
          setMessagesByConv((prev) => ({
            ...prev,
            [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
              id: item.clientMsgId,
              clientMsgId: item.clientMsgId,
              conversationId: item.conversationId,
              senderId: userProfile.uid,
              senderDeviceId: deviceId,
              type: item.type,
              body: item.body,
              attachmentId: item.attachmentId,
              mediaName: item.mediaName,
              mediaMime: item.mediaMime,
              mediaSize: item.mediaSize,
              mediaOriginalSize: item.mediaOriginalSize,
              mediaDurationSec: item.mediaDurationSec,
              mediaDataUrl: item.mediaDataUrl,
              replyTo: item.replyTo,
              forwarded: item.forwarded,
              encryptionVersion: 0,
              status: 'SENT',
              createdAt: item.createdAt,
            }),
          }));
          const peer = contacts.find((c) => c.contactUid === item.recipientUid);
          if (peer?.online) {
            setTimeout(() => {
              setMessagesByConv((prev) => ({
                ...prev,
                [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
                  id: item.clientMsgId,
                  clientMsgId: item.clientMsgId,
                  conversationId: item.conversationId,
                  senderId: userProfile.uid,
                  senderDeviceId: deviceId,
                  type: item.type,
                  body: item.body,
                  attachmentId: item.attachmentId,
                  mediaName: item.mediaName,
                  mediaMime: item.mediaMime,
                  mediaSize: item.mediaSize,
                  mediaOriginalSize: item.mediaOriginalSize,
                  mediaDurationSec: item.mediaDurationSec,
                  mediaDataUrl: item.mediaDataUrl,
                  replyTo: item.replyTo,
                  forwarded: item.forwarded,
                  encryptionVersion: 0,
                  status: 'READ',
                  createdAt: item.createdAt,
                  deliveredAt: new Date().toISOString(),
                  readAt: new Date().toISOString(),
                }),
              }));
            }, 450);
          }
        }
        setOutboxQueue((prev) => prev.filter((q) => q.clientMsgId !== item.clientMsgId));
      }
    } catch (err) {
      console.error('Outbox flush failed:', err);
    } finally {
      flushingRef.current = false;
    }
  }, [effectiveOffline, outboxQueue, userProfile, fbUser, deviceId, contacts]);

  useEffect(() => {
    if (!effectiveOffline && outboxQueue.length > 0) {
      void flushOutbox();
    }
  }, [effectiveOffline, outboxQueue.length, flushOutbox]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (fbUser) {
      try {
        await updateDoc(doc(db, 'presence', fbUser.uid), {
          online: false,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore
      }
      await signOut(auth);
    }
    setIsDemoMode(false);
    setUserProfile(null);
    setActiveConvId(null);
    setConversations([]);
    setContacts([]);
    setDirectoryUsers([]);
    setContactRequests([]);
    setMessagesByConv({});
  };

  const handleSelectConversation = (convId: string, targetMsgId?: string) => {
    setActiveConvId(convId);
    setJumpToMessageId(targetMsgId || null);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
    );
  };

  const handleSyncContactEmail = async (
    rawEmail: string,
  ): Promise<{ ok: boolean; message: string }> => {
    const email = normalizeEmail(rawEmail);
    if (!isValidGmailOrEmail(email)) {
      return { ok: false, message: 'Enter a valid Gmail address.' };
    }
    if (userProfile && normalizeEmail(userProfile.email) === email) {
      return { ok: false, message: 'That is your own Gmail address.' };
    }

    if (fbUser) {
      try {
        const emailHash = await hashEmailForIndex(email);
        const idxSnap = await getDoc(doc(db, 'emailIndex', emailHash));
        if (!idxSnap.exists()) {
          return {
            ok: false,
            message: 'No ChatMe account found for that Gmail yet. Ask them to sign in once.',
          };
        }
        const idx = idxSnap.data();
        const contactUid = String(idx.uid);
        const contactName =
          String(idx.displayName || email.split('@')[0]).trim().slice(0, 80) || 'ChatMe Contact';
        const contactAbout = String(idx.about || '').slice(0, 160);
        const contactPhoto = String(idx.photoUrl || '').slice(0, 1024);
        const contactRef = doc(db, 'users', fbUser.uid, 'contacts', contactUid);
        const existingContact = await getDoc(contactRef);
        if (existingContact.exists()) {
          await updateDoc(contactRef, {
            displayName: contactName,
            email,
            about: contactAbout,
            photoUrl: contactPhoto,
          });
        } else {
          await setDoc(contactRef, {
            contactUid,
            displayName: contactName,
            email,
            about: contactAbout,
            photoUrl: contactPhoto,
            addedAt: serverTimestamp(),
          });
        }
        return { ok: true, message: `${contactName} added to Contacts.` };
      } catch (err) {
        console.error('Sync contact failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to sync Gmail contact right now.',
        };
      }
    }

    const candidate = DEMO_DIRECTORY_CANDIDATES.find((c) => normalizeEmail(c.email) === email);
    const newContact: ContactItem = candidate || {
      contactUid: `demo_${email.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
      displayName: email.split('@')[0].replace(/[._]/g, ' '),
      email,
      about: 'Synced via Gmail',
      photoUrl: '',
      online: true,
      lastSeenAt: new Date().toISOString(),
    };
    setContacts((prev) =>
      prev.some((c) => normalizeEmail(c.email) === email) ? prev : [newContact, ...prev],
    );
    return { ok: true, message: `${newContact.displayName} added to Contacts.` };
  };

  const handleSendContactRequest = async (
    target: DirectoryUser,
  ): Promise<{ ok: boolean; message: string }> => {
    if (!userProfile || target.uid === userProfile.uid) {
      return { ok: false, message: 'Cannot send a request to this user.' };
    }
    const reqId = makeDirectConversationId(userProfile.uid, target.uid);
    const participants = [userProfile.uid, target.uid].sort();

    const fromName = (userProfile.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const fromAbout = (userProfile.about || '').slice(0, 160);
    const fromPhotoUrl = (userProfile.photoUrl || '').slice(0, 1024);
    const toName = (target.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const toAbout = (target.about || '').slice(0, 160);
    const toPhotoUrl = (target.photoUrl || '').slice(0, 1024);

    if (fbUser) {
      try {
        const reqRef = doc(db, 'contactRequests', reqId);
        const existingSnap = await getDoc(reqRef);
        if (existingSnap.exists()) {
          const status = String(existingSnap.data().status || '');
          if (status === 'DECLINED') {
            await updateDoc(reqRef, {
              fromUid: userProfile.uid,
              toUid: target.uid,
              fromName,
              fromAbout,
              fromPhotoUrl,
              toName,
              toAbout,
              toPhotoUrl,
              status: 'PENDING',
              updatedAt: serverTimestamp(),
            });
            return { ok: true, message: `Request sent again to ${toName}.` };
          }
          if (status === 'ACCEPTED') {
            return { ok: true, message: `${toName} is already in your contacts.` };
          }
          return { ok: true, message: `Request already pending for ${toName}.` };
        }

        await setDoc(reqRef, {
          id: reqId,
          participantIds: participants,
          fromUid: userProfile.uid,
          toUid: target.uid,
          fromName,
          fromAbout,
          fromPhotoUrl,
          toName,
          toAbout,
          toPhotoUrl,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true, message: `Contact request sent to ${toName}.` };
      } catch (err) {
        console.error('Send contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Failed to send contact request.',
        };
      }
    }

    const now = new Date().toISOString();
    setContactRequests((prev) => {
      const idx = prev.findIndex((r) => r.id === reqId);
      const nextReq: ContactRequestItem = {
        id: reqId,
        participantIds: participants,
        fromUid: userProfile.uid,
        toUid: target.uid,
        fromName,
        fromAbout,
        fromPhotoUrl,
        toName,
        toAbout,
        toPhotoUrl,
        status: 'PENDING',
        createdAt: idx >= 0 ? prev[idx].createdAt : now,
        updatedAt: now,
      };
      if (idx === -1) return [nextReq, ...prev];
      const copy = [...prev];
      copy[idx] = nextReq;
      return copy;
    });
    return { ok: true, message: `Contact request sent to ${toName}.` };
  };

  const handleRespondContactRequest = async (
    req: ContactRequestItem,
    accept: boolean,
  ): Promise<{ ok: boolean; message: string }> => {
    if (!userProfile) return { ok: false, message: 'Sign in required.' };

    const toName = (userProfile.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const toAbout = (userProfile.about || '').slice(0, 160);
    const toPhotoUrl = (userProfile.photoUrl || '').slice(0, 1024);
    const fromName = (req.fromName || 'ChatMe Contact').trim().slice(0, 80) || 'ChatMe Contact';
    const fromAbout = (req.fromAbout || '').slice(0, 160);
    const fromPhotoUrl = (req.fromPhotoUrl || '').slice(0, 1024);

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'contactRequests', req.id), {
          status: accept ? 'ACCEPTED' : 'DECLINED',
          toName,
          toAbout,
          toPhotoUrl,
          updatedAt: serverTimestamp(),
        });
        if (accept) {
          const contactRef = doc(db, 'users', fbUser.uid, 'contacts', req.fromUid);
          const existingContact = await getDoc(contactRef);
          if (existingContact.exists()) {
            await updateDoc(contactRef, {
              displayName: fromName,
              about: fromAbout,
              photoUrl: fromPhotoUrl,
            });
          } else {
            await setDoc(contactRef, {
              contactUid: req.fromUid,
              displayName: fromName,
              about: fromAbout,
              photoUrl: fromPhotoUrl,
              addedAt: serverTimestamp(),
            });
          }
        }
        return {
          ok: true,
          message: accept ? `${fromName} added to Contacts.` : `Declined request from ${fromName}.`,
        };
      } catch (err) {
        console.error('Respond contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to update contact request.',
        };
      }
    }

    setContactRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? { ...r, status: accept ? 'ACCEPTED' : 'DECLINED', updatedAt: new Date().toISOString() }
          : r,
      ),
    );
    if (accept) {
      const candidate = DEMO_DIRECTORY_CANDIDATES.find((c) => c.contactUid === req.fromUid);
      const newContact: ContactItem = candidate || {
        contactUid: req.fromUid,
        displayName: fromName,
        email: '',
        about: fromAbout,
        photoUrl: fromPhotoUrl,
        online: true,
        lastSeenAt: new Date().toISOString(),
      };
      setContacts((prev) =>
        prev.some((c) => c.contactUid === newContact.contactUid) ? prev : [newContact, ...prev],
      );
    }
    return {
      ok: true,
      message: accept ? `${fromName} added to Contacts.` : `Declined request from ${fromName}.`,
    };
  };

  const handleCancelContactRequest = async (
    req: ContactRequestItem,
  ): Promise<{ ok: boolean; message: string }> => {
    if (fbUser) {
      try {
        await deleteDoc(doc(db, 'contactRequests', req.id));
        return { ok: true, message: `Canceled request to ${req.toName}.` };
      } catch (err) {
        console.error('Cancel contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to cancel contact request.',
        };
      }
    }
    setContactRequests((prev) => prev.filter((r) => r.id !== req.id));
    return { ok: true, message: `Canceled request to ${req.toName}.` };
  };

  const ensureConversationForPeer = useCallback(
    async (peer: {
      uid: string;
      displayName: string;
      email: string;
      photoUrl: string;
    }): Promise<string> => {
      if (!userProfile) throw new Error('User not signed in');
      const convId = makeDirectConversationId(userProfile.uid, peer.uid);

      if (fbUser) {
        if (!conversations.some((c) => c.id === convId)) {
          const convRef = doc(db, 'conversations', convId);
          const snap = await getDoc(convRef);
          if (!snap.exists()) {
            const sortedParticipants = [userProfile.uid, peer.uid].sort();
            await setDoc(convRef, {
              id: convId,
              type: 'DIRECT',
              participantIds: sortedParticipants,
              lastMessageText: '',
              lastMessageSenderId: '',
              createdBy: userProfile.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } else {
        setConversations((prev) => {
          if (prev.some((c) => c.id === convId)) return prev;
          return [
            {
              id: convId,
              peerUid: peer.uid,
              peerName: peer.displayName,
              peerEmail: peer.email,
              peerPhotoUrl: peer.photoUrl,
              lastMessageText: '',
              lastMessageAt: new Date().toISOString(),
              lastMessageSenderId: '',
              unreadCount: 0,
            },
            ...prev,
          ];
        });
      }
      return convId;
    },
    [userProfile, fbUser, conversations],
  );

  const handleStartChatWithContact = async (contact: ContactItem) => {
    const convId = await ensureConversationForPeer({
      uid: contact.contactUid,
      displayName: contact.displayName,
      email: contact.email,
      photoUrl: contact.photoUrl,
    });
    setActiveConvId(convId);
    setActiveTab('chats');
  };

  const handleSaveProfile = async (
    updates: Partial<UserProfile>,
    nextDiscoverable: boolean,
  ) => {
    if (!userProfile) return;
    const nextProfile: UserProfile = {
      ...userProfile,
      ...updates,
      displayName: (updates.displayName ?? userProfile.displayName).trim().slice(0, 80) || 'ChatMe User',
      about: (updates.about ?? userProfile.about).slice(0, 160),
      photoUrl: (updates.photoUrl ?? userProfile.photoUrl).slice(0, 1024),
    };
    setUserProfile(nextProfile);
    setDiscoverable(nextDiscoverable);

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), {
          displayName: nextProfile.displayName,
          about: nextProfile.about,
          privacyLastSeen: nextProfile.privacyLastSeen,
          privacyReadReceipts: nextProfile.privacyReadReceipts,
          updatedAt: serverTimestamp(),
        });

        const dirRef = doc(db, 'directory', fbUser.uid);
        const dirSnap = await getDoc(dirRef);
        if (dirSnap.exists()) {
          await updateDoc(dirRef, {
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            discoverable: nextDiscoverable,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(dirRef, {
            uid: fbUser.uid,
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            photoUrl: nextProfile.photoUrl,
            discoverable: nextDiscoverable,
            updatedAt: serverTimestamp(),
          });
        }

        const emailHash = await hashEmailForIndex(nextProfile.email);
        const idxRef = doc(db, 'emailIndex', emailHash);
        const idxSnap = await getDoc(idxRef);
        if (idxSnap.exists()) {
          await updateDoc(idxRef, {
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(idxRef, {
            uid: fbUser.uid,
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            photoUrl: nextProfile.photoUrl,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
      }
    }
  };

  const handleTogglePush = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    const granted = perm === 'granted';
    setPushEnabled(granted);
    if (granted) {
      new Notification('ChatMe Notifications Enabled', {
        body: 'You will receive alerts for incoming BiroBlue messages.',
      });
    }
  };

  const dispatchMessageToConversation = useCallback(
    async (
      targetConvId: string,
      recipientUid: string,
      payload: {
        body: string;
        media?: PreparedMediaPayload;
        replyTo?: ReplySnapshot;
        forwarded?: boolean;
      },
    ) => {
      if (!userProfile) return;
      const clientMsgId = makeClientId('msg');
      const attachmentId = payload.media ? makeClientId('att') : undefined;
      const nowIso = new Date().toISOString();
      const msgType = payload.media ? payload.media.type : 'TEXT';

      if (attachmentId && payload.media?.dataUrl) {
        attachmentCacheRef.current[attachmentId] = payload.media.dataUrl;
      }

      const optimisticMsg: ChatMessage = {
        id: clientMsgId,
        clientMsgId,
        conversationId: targetConvId,
        senderId: userProfile.uid,
        senderDeviceId: deviceId,
        type: msgType,
        body: payload.body,
        attachmentId,
        mediaName: payload.media?.fileName,
        mediaMime: payload.media?.mimeType,
        mediaSize: payload.media?.compressedBytes,
        mediaOriginalSize: payload.media?.originalBytes,
        mediaDurationSec: payload.media?.durationSec,
        mediaDataUrl: payload.media?.dataUrl,
        replyTo: payload.replyTo,
        forwarded: payload.forwarded,
        encryptionVersion: 0,
        status: 'PENDING',
        createdAt: nowIso,
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [targetConvId]: upsertChatMessage(prev[targetConvId] || [], optimisticMsg),
      }));

      const preview = formatMessagePreview(optimisticMsg);
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  lastMessageText: preview,
                  lastMessageAt: nowIso,
                  lastMessageSenderId: userProfile.uid,
                }
              : c,
          )
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
      );

      setOutboxQueue((prev) =>
        enqueueOutbox(prev, {
          clientMsgId,
          conversationId: targetConvId,
          recipientUid,
          type: msgType,
          body: payload.body,
          attachmentId,
          mediaName: payload.media?.fileName,
          mediaMime: payload.media?.mimeType,
          mediaSize: payload.media?.compressedBytes,
          mediaOriginalSize: payload.media?.originalBytes,
          mediaDurationSec: payload.media?.durationSec,
          mediaDataUrl: payload.media?.dataUrl,
          replyTo: payload.replyTo,
          forwarded: payload.forwarded,
          createdAt: nowIso,
          attempts: 0,
          nextRetryAt: Date.now(),
        }),
      );

      if (isDemoMode && !effectiveOffline && !payload.forwarded) {
        const peer = contacts.find((c) => c.contactUid === recipientUid);
        if (peer?.online && msgType === 'TEXT' && payload.body.trim()) {
          setTimeout(() => {
            setTypingByConv((prev) => ({ ...prev, [targetConvId]: true }));
          }, 800);
          setTimeout(() => {
            setTypingByConv((prev) => ({ ...prev, [targetConvId]: false }));
            const replyTime = new Date().toISOString();
            const replyMsg: ChatMessage = {
              id: makeClientId('reply'),
              clientMsgId: makeClientId('reply'),
              conversationId: targetConvId,
              senderId: recipientUid,
              senderDeviceId: 'peer',
              type: 'TEXT',
              body: `Got it: "${payload.body.slice(0, 60)}" — received clearly on ChatMe!`,
              encryptionVersion: 0,
              status: 'READ',
              createdAt: replyTime,
              deliveredAt: replyTime,
              readAt: replyTime,
            };
            setMessagesByConv((prev) => ({
              ...prev,
              [targetConvId]: upsertChatMessage(prev[targetConvId] || [], replyMsg),
            }));
          }, 1700);
        }
      }
    },
    [userProfile, deviceId, isDemoMode, effectiveOffline, contacts],
  );

  const handleSendMessage = async (payload: {
    body: string;
    media?: PreparedMediaPayload;
    replyTo?: ReplySnapshot;
  }) => {
    if (!activeConversation) return;
    await dispatchMessageToConversation(activeConversation.id, activeConversation.peerUid, payload);
  };

  const handleEditMessage = async (msg: ChatMessage, newBody: string) => {
    const trimmed = newBody.trim();
    if (!trimmed || msg.deletedForEveryone) return;
    const nowIso = new Date().toISOString();

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, body: trimmed, editedAt: nowIso } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          body: trimmed,
          editedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleDeleteForMe = async (msg: ChatMessage) => {
    if (!userProfile) return;
    const nextDeletedFor = Array.from(new Set([...(msg.deletedFor || []), userProfile.uid]));

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, deletedFor: nextDeletedFor } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          deletedFor: nextDeletedFor,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleDeleteForEveryone = async (msg: ChatMessage) => {
    if (!userProfile || msg.senderId !== userProfile.uid) return;
    const nowIso = new Date().toISOString();

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id
          ? {
              ...m,
              deletedForEveryone: true,
              body: '',
              mediaDataUrl: undefined,
              editedAt: nowIso,
            }
          : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          deletedForEveryone: true,
          body: '',
          editedAt: serverTimestamp(),
        });
        if (msg.attachmentId) {
          await deleteDoc(
            doc(db, 'conversations', msg.conversationId, 'attachments', msg.attachmentId),
          ).catch(() => undefined);
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleToggleReaction = async (msg: ChatMessage, emoji: string) => {
    if (!userProfile || msg.deletedForEveryone) return;
    const nextReactions = toggleReactionMap(msg.reactions, userProfile.uid, emoji);

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, reactions: nextReactions } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          reactions: nextReactions,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleConfirmForward = async (targetUids: string[]) => {
    if (!forwardingMessage || targetUids.length === 0) return;

    const mediaPayload: PreparedMediaPayload | undefined =
      forwardingMessage.type !== 'TEXT' && forwardingMessage.mediaDataUrl
        ? {
            type: forwardingMessage.type,
            dataUrl: forwardingMessage.mediaDataUrl,
            mimeType: forwardingMessage.mediaMime || 'application/octet-stream',
            fileName: forwardingMessage.mediaName || 'forwarded-file',
            compressedBytes: forwardingMessage.mediaSize || forwardingMessage.mediaDataUrl.length,
            originalBytes:
              forwardingMessage.mediaOriginalSize ||
              forwardingMessage.mediaSize ||
              forwardingMessage.mediaDataUrl.length,
            durationSec: forwardingMessage.mediaDurationSec,
          }
        : undefined;

    for (const targetUid of targetUids) {
      const contact = contacts.find((c) => c.contactUid === targetUid);
      const dir = directoryUsers.find((d) => d.uid === targetUid);
      const convId = await ensureConversationForPeer({
        uid: targetUid,
        displayName: contact?.displayName || dir?.displayName || 'ChatMe Contact',
        email: contact?.email || '',
        photoUrl: contact?.photoUrl || dir?.photoUrl || '',
      });
      await dispatchMessageToConversation(convId, targetUid, {
        body: forwardingMessage.body,
        media: mediaPayload,
        forwarded: true,
      });
    }
    if (targetUids.length === 1 && userProfile) {
      setActiveConvId(makeDirectConversationId(userProfile.uid, targetUids[0]));
      setActiveTab('chats');
    }
  };

  // Transition-only typing updates to Firestore (never writes on every keystroke)
  const handleTypingChange = (isTyping: boolean) => {
    if (!fbUser || !activeConversation || effectiveOffline) return;
    if (lastTypingStateRef.current === isTyping) return;
    lastTypingStateRef.current = isTyping;

    const typingRef = doc(db, 'conversations', activeConversation.id, 'typing', fbUser.uid);
    void setDoc(typingRef, {
      uid: fbUser.uid,
      isTyping,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  };

  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#F5F8FC] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-[#0E4DA4]">Loading ChatMe...</p>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <SignInView
        onGoogleSignIn={handleGoogleSignIn}
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

  const activeMessages = activeConvId ? messagesByConv[activeConvId] || [] : [];
  const outboxForActiveChat = activeConvId
    ? outboxQueue.filter((q) => q.conversationId === activeConvId).length
    : 0;

  return (
    <div className="h-dvh w-full flex bg-[#F5F8FC] overflow-hidden">
      <Sidebar
        user={userProfile}
        discoverable={discoverable}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        conversations={enrichedConversations}
        messagesByConv={messagesByConv}
        contacts={contacts}
        directoryUsers={directoryUsers}
        contactRequests={contactRequests}
        activeConversationId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onStartChatWithContact={handleStartChatWithContact}
        onSyncContactEmail={handleSyncContactEmail}
        onSendContactRequest={handleSendContactRequest}
        onRespondContactRequest={handleRespondContactRequest}
        onCancelContactRequest={handleCancelContactRequest}
        onSaveProfile={handleSaveProfile}
        isOfflineSimulated={effectiveOffline}
        onToggleOffline={() => setIsOfflineSimulated((v) => !v)}
        outboxCount={outboxQueue.length}
        pushEnabled={pushEnabled}
        onTogglePush={handleTogglePush}
        onOpenMobileModal={() => setMobileModalOpen(true)}
        onSignOut={handleSignOut}
        isDemoMode={isDemoMode}
      />

      <ChatThread
        currentUid={userProfile.uid}
        conversation={activeConversation}
        peerContact={activePeerContact}
        messages={activeMessages}
        isPeerTyping={activeConvId ? Boolean(typingByConv[activeConvId]) : false}
        isOffline={effectiveOffline}
        outboxCountForChat={outboxForActiveChat}
        jumpToMessageId={jumpToMessageId}
        onClearJumpToMessage={() => setJumpToMessageId(null)}
        onBack={() => setActiveConvId(null)}
        onSendMessage={handleSendMessage}
        onEditMessage={handleEditMessage}
        onDeleteForMe={handleDeleteForMe}
        onDeleteForEveryone={handleDeleteForEveryone}
        onToggleReaction={handleToggleReaction}
        onOpenForward={(msg) => setForwardingMessage(msg)}
        onRequestHydrateAttachment={(cid, aid) => void handleRequestHydrateAttachment(cid, aid)}
        onTypingChange={handleTypingChange}
        onFlushOutbox={() => void flushOutbox()}
      />

      <ForwardModal
        message={forwardingMessage}
        conversations={enrichedConversations}
        contacts={contacts}
        onClose={() => setForwardingMessage(null)}
        onConfirmForward={handleConfirmForward}
      />

      <MobileApkModal
        isOpen={mobileModalOpen}
        onClose={() => setMobileModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChatMeWorkspace />
    </ErrorBoundary>
  );
}
