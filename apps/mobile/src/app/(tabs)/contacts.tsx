import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  listContacts,
  upsertContact,
  upsertConversation,
  type LocalContact,
} from '../../db/sqlite';
import { getApiBaseUrl, getFreshFirebaseIdToken } from '../../services/auth';
import { BRAND_COLORS } from '../../theme/colors';

async function sha256EmailHex(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const data = new TextEncoder().encode(`chatme_biroblue_contact_v1:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function ContactsTabScreen() {
  const router = useRouter();
  const [emailInput, setEmailInput] = useState('');
  const [contacts, setContacts] = useState<LocalContact[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    void listContacts().then(setContacts);
  }, []);

  const handleSyncEmail = async () => {
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned.includes('@')) {
      setStatusMsg('Enter a valid Gmail address.');
      return;
    }
    setStatusMsg('Checking directory...');
    const token = await getFreshFirebaseIdToken();
    const apiUrl = await getApiBaseUrl();
    const emailHash = await sha256EmailHex(cleaned);

    const res = await fetch(`${apiUrl}/api/v1/contacts/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ emailHashes: [emailHash] }),
    });
    const data = await res.json();
    const matches = data.contacts || [];
    if (matches.length === 0) {
      setStatusMsg('No ChatMe user found for that Gmail yet.');
      return;
    }

    for (const m of matches) {
      await upsertContact({
        userId: m.id,
        displayName: m.displayName,
        email: m.email,
        about: m.about || '',
        photoUrl: m.photoUrl || null,
        online: m.online ? 1 : 0,
        lastSeenAt: m.lastSeenAt || null,
      });
    }
    setContacts(await listContacts());
    setEmailInput('');
    setStatusMsg('Contact synced!');
  };

  const handleOpenChat = async (contact: LocalContact) => {
    const token = await getFreshFirebaseIdToken();
    const apiUrl = await getApiBaseUrl();
    const res = await fetch(`${apiUrl}/api/v1/conversations/direct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ peerUserId: contact.userId }),
    });
    const data = await res.json();
    if (data.conversation?.id) {
      await upsertConversation({
        id: data.conversation.id,
        peerUserId: contact.userId,
        peerName: contact.displayName,
        peerEmail: contact.email,
        peerPhotoUrl: contact.photoUrl,
        lastMessageText: '',
        lastMessageAt: new Date().toISOString(),
        unreadCount: 0,
      });
      router.push(`/chat/${data.conversation.id}?name=${encodeURIComponent(contact.displayName)}`);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.syncBox}>
        <TextInput
          value={emailInput}
          onChangeText={setEmailInput}
          placeholder="friend@gmail.com"
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />
        <TouchableOpacity style={styles.syncBtn} onPress={handleSyncEmail}>
          <Text style={styles.syncBtnText}>Sync</Text>
        </TouchableOpacity>
      </View>

      {statusMsg && <Text style={styles.status}>{statusMsg}</Text>}

      <FlatList
        data={contacts}
        keyExtractor={(c) => c.userId}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} onPress={() => void handleOpenChat(item)}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.displayName.slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.displayName}</Text>
              <Text style={styles.about}>{item.online ? 'online' : item.email}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_COLORS.white },
  syncBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: BRAND_COLORS.border,
  },
  input: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: BRAND_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: BRAND_COLORS.canvas,
  },
  syncBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.biroBlue,
    justifyContent: 'center',
  },
  syncBtnText: { color: BRAND_COLORS.white, fontWeight: '700' },
  status: { paddingHorizontal: 16, paddingVertical: 8, color: BRAND_COLORS.biroBlue, fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: BRAND_COLORS.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: BRAND_COLORS.biroBlueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: BRAND_COLORS.biroBlue, fontWeight: '700' },
  name: { fontSize: 15, fontWeight: '700', color: BRAND_COLORS.ink },
  about: { fontSize: 12, color: BRAND_COLORS.muted },
});
