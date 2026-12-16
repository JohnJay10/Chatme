import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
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
import { io, type Socket } from 'socket.io-client';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { ChatThread } from './components/ChatThread';
import { MobileApkModal } from './components/MobileApkModal';
import {
  enqueueOutbox,
  hashEmailForIndex,
  isValidGmailOrEmail,
  makeClientId,
  makeDirectConversationId,
  normalizeEmail,
  upsertChatMessage,
  type ChatMessage,
  type ContactItem,
  type ConversationSummary,
  type OutboxQueueItem,
  type UserProfile,
} from './lib/chatLogic';
import { buildInitialDemoState, DEMO_DIRECTORY_CANDIDATES } from './lib/demoSeed';

const DEMO_STORAGE_KEY = 'chatme_demo_workspace_v1';
const OUTBOX_STORAGE_PREFIX = 'chatme_outbox_v1_';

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
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return true;
    try {
      return localStorage.getItem('chatme_active_demo') === '1';
    } catch {
      return false;
    }
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [outboxQueue, setOutboxQueue] = useState<OutboxQueueItem[]>([]);

  const [activeTab, setActiveTab] = useState<SidebarTab>('chats');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [typingByConv, setTypingByConv] = useState<Record<string, boolean>>({});
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  );
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const flushingRef = useRef(false);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const effectiveOffline = isOfflineSimulated || browserOffline;

  // Monitor browser online/offline transitions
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
        try {
          localStorage.removeItem('chatme_active_demo');
        } catch {
          // ignore
        }
      }
    });
    return unsub;
  }, []);

  // Load persisted Demo Workspace state
  useEffect(() => {
    if (!isDemoMode || fbUser) return;
    let seed = buildInitialDemoState();
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ReturnType<typeof buildInitialDemoState>;
        if (parsed?.user?.uid && Array.isArray(parsed.conversations)) {
          seed = parsed;
        }
      }
    } catch {
      // Fallback to fresh seed
    }
    setUserProfile(seed.user);
    setContacts(seed.contacts);
    setConversations(seed.conversations);
    setMessagesByConv(seed.messagesByConv);

    try {
      const savedOutbox = localStorage.getItem(`${OUTBOX_STORAGE_PREFIX}${seed.user.uid}`);
      if (savedOutbox) {
        setOutboxQueue(JSON.parse(savedOutbox) as OutboxQueueItem[]);
      }
    } catch {
      // ignore
    }
  }, [isDemoMode, fbUser]);

  // Persist Demo Workspace state
  useEffect(() => {
    if (!isDemoMode || fbUser || !userProfile) return;
    try {
      localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({
          user: userProfile,
          contacts,
          conversations,
          messagesByConv,
        }),
      );
    } catch {
      // ignore quota errors
    }
  }, [isDemoMode, fbUser, userProfile, contacts, conversations, messagesByConv]);

  // Persist Outbox queue locally
  useEffect(() => {
    if (!userProfile) return;
    try {
      localStorage.setItem(
        `${OUTBOX_STORAGE_PREFIX}${userProfile.uid}`,
        JSON.stringify(outboxQueue),
      );
    } catch {
      // ignore
    }
  }, [userProfile, outboxQueue]);

  // Initialize Firebase user profile, emailIndex, device, and presence on login
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !fbUser.email) return;

    let cancelled = false;
    const uid = fbUser.uid;
    const email = normalizeEmail(fbUser.email);

    const bootstrapUser = async () => {
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        const defaultName = fbUser.displayName?.trim() || email.split('@')[0] || 'ChatMe User';

        if (!snap.exists()) {
          const newUser = {
            uid,
            email,
            displayName: defaultName.slice(0, 80),
            about: 'Hey there! I am using ChatMe.',
            photoUrl: fbUser.photoURL || '',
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
          if (!cancelled) {
            setUserProfile({
              uid,
              email: String(data.email || email),
              displayName: String(data.displayName || defaultName),
              about: String(data.about || ''),
              photoUrl: String(data.photoUrl || ''),
              privacyLastSeen: (data.privacyLastSeen as UserProfile['privacyLastSeen']) || 'everyone',
              privacyReadReceipts: Boolean(data.privacyReadReceipts ?? true),
            });
          }
        }

        const emailHash = await hashEmailForIndex(email);
        const idxRef = doc(db, 'emailIndex', emailHash);
        const idxSnap = await getDoc(idxRef);
        if (!idxSnap.exists()) {
          await setDoc(idxRef, {
            uid,
            displayName: defaultName.slice(0, 80),
            about: 'Hey there! I am using ChatMe.',
            photoUrl: fbUser.photoURL || '',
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

    return () => {
      cancelled = true;
    };
  }, [authReady, fbUser, deviceId]);

  // Firestore real-time contacts & conversations listeners (authenticated mode)
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;

    const contactsQuery = query(collection(db, 'users', uid, 'contacts'), limit(50));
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
      unsubConvs();
    };
  }, [authReady, fbUser]);

  // Firestore active conversation messages listener
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !activeConvId) return;

    const msgPath = `conversations/${activeConvId}/messages`;
    const msgQuery = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(
      msgQuery,
      (snapshot) => {
        const msgs: ChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            clientMsgId: String(data.clientMsgId || d.id),
            conversationId: String(data.conversationId || activeConvId),
            senderId: String(data.senderId),
            senderDeviceId: String(data.senderDeviceId || 'web'),
            type: 'TEXT',
            body: String(data.body || ''),
            encryptionVersion: 0,
            status: (data.status as ChatMessage['status']) || 'SENT',
            createdAt: tsToIso(data.createdAt),
            deliveredAt: data.deliveredAt ? tsToIso(data.deliveredAt) : undefined,
            readAt: data.readAt ? tsToIso(data.readAt) : undefined,
          };
        });
        setMessagesByConv((prev) => ({
          ...prev,
          [activeConvId]: msgs,
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath),
    );

    return unsub;
  }, [authReady, fbUser, activeConvId]);

  // Mark incoming messages in active conversation as READ in Firestore (outside onSnapshot)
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
            deliveredAt: m.deliveredAt ? serverTimestamp() : serverTimestamp(),
            readAt: serverTimestamp(),
          });
        } catch {
          // Ignore transient permission/race if already updated
        }
      }
      socketRef.current?.emit('message:ack', {
        conversationId: activeConvId,
        messageIds: unreadFromPeer.map((m) => m.id),
        status: 'READ',
        recipientUid: unreadFromPeer[0].senderId,
      });
    };

    void markRead();
  }, [fbUser, activeConvId, messagesByConv, effectiveOffline]);

  // Socket.IO connection for live typing, presence, and instant relay
  useEffect(() => {
    if (!userProfile || effectiveOffline) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    let cancelled = false;
    const connectSocket = async () => {
      let authPayload: Record<string, string> = {};
      if (fbUser) {
        const token = await fbUser.getIdToken();
        authPayload = { token };
      } else if (isDemoMode) {
        authPayload = { demoUid: userProfile.uid };
      }
      if (cancelled) return;

      const socket = io({
        auth: authPayload,
        transports: ['websocket', 'polling'],
        reconnectionDelay: 1000,
        reconnectionDelayMax: 15000,
      });

      socket.on('typing:update', (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
        if (payload.userId === userProfile.uid) return;
        setTypingByConv((prev) => ({
          ...prev,
          [payload.conversationId]: payload.isTyping,
        }));
      });

      socket.on('presence:update', (payload: { userId: string; online: boolean; lastSeenAt: string }) => {
        setContacts((prev) =>
          prev.map((c) =>
            c.contactUid === payload.userId
              ? { ...c, online: payload.online, lastSeenAt: payload.lastSeenAt }
              : c,
          ),
        );
      });

      socket.on('message:new', (msg: ChatMessage) => {
        setMessagesByConv((prev) => ({
          ...prev,
          [msg.conversationId]: upsertChatMessage(prev[msg.conversationId] || [], msg),
        }));
      });

      socketRef.current = socket;
    };

    void connectSocket();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [userProfile, fbUser, isDemoMode, effectiveOffline]);

  // Enrich conversations with contact display names & avatars
  const enrichedConversations = useMemo(() => {
    const byUid = new Map(contacts.map((c) => [c.contactUid, c]));
    return conversations.map((c) => {
      const peer = byUid.get(c.peerUid);
      if (!peer) return c;
      return {
        ...c,
        peerName: peer.displayName,
        peerEmail: peer.email,
        peerPhotoUrl: peer.photoUrl,
      };
    });
  }, [conversations, contacts]);

  const activeConversation = useMemo(
    () => enrichedConversations.find((c) => c.id === activeConvId) || null,
    [enrichedConversations, activeConvId],
  );

  const activePeerContact = useMemo(() => {
    if (!activeConversation) return null;
    return contacts.find((c) => c.contactUid === activeConversation.peerUid) || null;
  }, [activeConversation, contacts]);

  // Flush offline outbox queue sequentially when online
  const flushOutbox = useCallback(async () => {
    if (effectiveOffline || flushingRef.current || outboxQueue.length === 0 || !userProfile) {
      return;
    }
    flushingRef.current = true;

    try {
      const queueSnapshot = [...outboxQueue];
      for (const item of queueSnapshot) {
        if (fbUser) {
          const msgRef = doc(
            db,
            'conversations',
            item.conversationId,
            'messages',
            item.clientMsgId,
          );
          await setDoc(msgRef, {
            id: item.clientMsgId,
            clientMsgId: item.clientMsgId,
            conversationId: item.conversationId,
            senderId: userProfile.uid,
            senderDeviceId: deviceId,
            type: 'TEXT',
            body: item.body,
            encryptionVersion: 0,
            status: 'SENT',
            createdAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'conversations', item.conversationId), {
            lastMessageText: item.body,
            lastMessageSenderId: userProfile.uid,
            lastMessageAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          socketRef.current?.emit('message:send', {
            clientMsgId: item.clientMsgId,
            conversationId: item.conversationId,
            senderDeviceId: deviceId,
            recipientUid: item.recipientUid,
            type: 'TEXT',
            body: item.body,
            encryptionVersion: 0,
          });
        } else {
          // Demo mode sequential flush with realistic SENT -> DELIVERED -> READ progression
          await new Promise((r) => setTimeout(r, 150));
          setMessagesByConv((prev) => ({
            ...prev,
            [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
              id: item.clientMsgId,
              clientMsgId: item.clientMsgId,
              conversationId: item.conversationId,
              senderId: userProfile.uid,
              senderDeviceId: deviceId,
              type: 'TEXT',
              body: item.body,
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
                  type: 'TEXT',
                  body: item.body,
                  encryptionVersion: 0,
                  status: 'DELIVERED',
                  createdAt: item.createdAt,
                  deliveredAt: new Date().toISOString(),
                }),
              }));
            }, 350);

            setTimeout(() => {
              setMessagesByConv((prev) => ({
                ...prev,
                [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
                  id: item.clientMsgId,
                  clientMsgId: item.clientMsgId,
                  conversationId: item.conversationId,
                  senderId: userProfile.uid,
                  senderDeviceId: deviceId,
                  type: 'TEXT',
                  body: item.body,
                  encryptionVersion: 0,
                  status: 'READ',
                  createdAt: item.createdAt,
                  deliveredAt: new Date().toISOString(),
                  readAt: new Date().toISOString(),
                }),
              }));
            }, 900);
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

  // Handlers
  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleStartDemo = () => {
    setAuthError(null);
    setIsDemoMode(true);
    try {
      localStorage.setItem('chatme_active_demo', '1');
    } catch {
      // ignore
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
        // ignore offline signout presence error
      }
      await signOut(auth);
    }
    setIsDemoMode(false);
    try {
      localStorage.removeItem('chatme_active_demo');
    } catch {
      // ignore
    }
    setUserProfile(null);
    setActiveConvId(null);
    setConversations([]);
    setContacts([]);
    setMessagesByConv({});
  };

  const handleSelectConversation = (convId: string) => {
    setActiveConvId(convId);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
    );
    if (isDemoMode) {
      setMessagesByConv((prev) => ({
        ...prev,
        [convId]: (prev[convId] || []).map((m) =>
          m.senderId !== userProfile?.uid && m.status !== 'READ'
            ? { ...m, status: 'READ', readAt: new Date().toISOString() }
            : m,
        ),
      }));
    }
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
        await setDoc(doc(db, 'users', fbUser.uid, 'contacts', contactUid), {
          contactUid,
          displayName: String(idx.displayName || email.split('@')[0]),
          email,
          about: String(idx.about || ''),
          photoUrl: String(idx.photoUrl || ''),
          addedAt: serverTimestamp(),
        });
        return { ok: true, message: `${idx.displayName || email} added to Contacts.` };
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'emailIndex');
      }
    }

    // Demo mode directory lookup or instant local contact creation
    const existing = contacts.find((c) => normalizeEmail(c.email) === email);
    if (existing) {
      return { ok: true, message: `${existing.displayName} is already in Contacts.` };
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
    setContacts((prev) => [newContact, ...prev]);
    return { ok: true, message: `${newContact.displayName} added to Contacts.` };
  };

  const handleStartChatWithContact = async (contact: ContactItem) => {
    if (!userProfile) return;
    const convId = makeDirectConversationId(userProfile.uid, contact.contactUid);

    if (fbUser) {
      const convRef = doc(db, 'conversations', convId);
      const snap = await getDoc(convRef);
      if (!snap.exists()) {
        const sortedParticipants = [userProfile.uid, contact.contactUid].sort();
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
    } else {
      setConversations((prev) => {
        if (prev.some((c) => c.id === convId)) return prev;
        return [
          {
            id: convId,
            peerUid: contact.contactUid,
            peerName: contact.displayName,
            peerEmail: contact.email,
            peerPhotoUrl: contact.photoUrl,
            lastMessageText: '',
            lastMessageAt: new Date().toISOString(),
            lastMessageSenderId: '',
            unreadCount: 0,
          },
          ...prev,
        ];
      });
    }

    setActiveConvId(convId);
    setActiveTab('chats');
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!userProfile) return;
    const nextProfile: UserProfile = {
      ...userProfile,
      ...updates,
    };
    setUserProfile(nextProfile);

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), {
          displayName: nextProfile.displayName,
          about: nextProfile.about,
          privacyLastSeen: nextProfile.privacyLastSeen,
          privacyReadReceipts: nextProfile.privacyReadReceipts,
          updatedAt: serverTimestamp(),
        });
        const emailHash = await hashEmailForIndex(nextProfile.email);
        await updateDoc(doc(db, 'emailIndex', emailHash), {
          displayName: nextProfile.displayName,
          about: nextProfile.about,
          updatedAt: serverTimestamp(),
        });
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

  const handleSendMessage = async (body: string) => {
    if (!userProfile || !activeConversation) return;
    const clientMsgId = makeClientId('msg');
    const nowIso = new Date().toISOString();

    const optimisticMsg: ChatMessage = {
      id: clientMsgId,
      clientMsgId,
      conversationId: activeConversation.id,
      senderId: userProfile.uid,
      senderDeviceId: deviceId,
      type: 'TEXT',
      body,
      encryptionVersion: 0,
      status: 'PENDING',
      createdAt: nowIso,
    };

    // Write locally first (offline-first)
    setMessagesByConv((prev) => ({
      ...prev,
      [activeConversation.id]: upsertChatMessage(
        prev[activeConversation.id] || [],
        optimisticMsg,
      ),
    }));

    setConversations((prev) =>
      prev
        .map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                lastMessageText: body,
                lastMessageAt: nowIso,
                lastMessageSenderId: userProfile.uid,
              }
            : c,
        )
        .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
    );

    const queueEntry: OutboxQueueItem = {
      clientMsgId,
      conversationId: activeConversation.id,
      recipientUid: activeConversation.peerUid,
      body,
      createdAt: nowIso,
      attempts: 0,
      nextRetryAt: Date.now(),
    };

    setOutboxQueue((prev) => enqueueOutbox(prev, queueEntry));

    // In Demo mode, if online & peer is online, trigger a realistic typing + reply
    if (isDemoMode && !effectiveOffline && activePeerContact?.online) {
      const targetConvId = activeConversation.id;
      const peerUid = activeConversation.peerUid;
      setTimeout(() => {
        setTypingByConv((prev) => ({ ...prev, [targetConvId]: true }));
      }, 1050);

      setTimeout(() => {
        setTypingByConv((prev) => ({ ...prev, [targetConvId]: false }));
        const replyTime = new Date().toISOString();
        const replyMsg: ChatMessage = {
          id: makeClientId('reply'),
          clientMsgId: makeClientId('reply'),
          conversationId: targetConvId,
          senderId: peerUid,
          senderDeviceId: 'android_peer',
          type: 'TEXT',
          body: `Got it: "${body.slice(0, 60)}" — received clearly on ChatMe!`,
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
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === targetConvId
                ? {
                    ...c,
                    lastMessageText: replyMsg.body,
                    lastMessageAt: replyTime,
                    lastMessageSenderId: peerUid,
                  }
                : c,
            )
            .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
        );
      }, 2200);
    }
  };

  const handleTypingChange = (isTyping: boolean) => {
    if (!activeConversation || effectiveOffline) return;
    socketRef.current?.emit(isTyping ? 'typing:start' : 'typing:stop', {
      conversationId: activeConversation.id,
      recipientUid: activeConversation.peerUid,
    });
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
        onStartDemo={handleStartDemo}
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
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        conversations={enrichedConversations}
        contacts={contacts}
        activeConversationId={activeConvId}
        onSelectConversation={handleSelectConversation}
        onStartChatWithContact={handleStartChatWithContact}
        onSyncContactEmail={handleSyncContactEmail}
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
        onBack={() => setActiveConvId(null)}
        onSendMessage={handleSendMessage}
        onTypingChange={handleTypingChange}
        onFlushOutbox={() => void flushOutbox()}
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
