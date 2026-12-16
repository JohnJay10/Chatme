import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Check, CheckCheck, Clock, Send } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { listMessagesForConversation, type LocalMessage } from '../../db/sqlite';
import { getSavedServerUserId } from '../../services/auth';
import { syncEngine } from '../../services/syncEngine';
import { BRAND_COLORS } from '../../theme/colors';

export default function ChatDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    const rows = await listMessagesForConversation(id);
    setMessages(rows);
  }, [id]);

  useEffect(() => {
    void getSavedServerUserId().then(setMyUserId);
    void load();
    return syncEngine.subscribe(() => void load());
  }, [load]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !id || !myUserId) return;
    setDraft('');
    syncEngine.emitTyping(id, false);
    await syncEngine.sendMessageOfflineFirst({
      conversationId: id,
      senderId: myUserId,
      body: text,
    });
  };

  const renderTick = (status: LocalMessage['status']) => {
    if (status === 'PENDING') return <Clock size={14} color={BRAND_COLORS.muted} />;
    if (status === 'SENT') return <Check size={14} color={BRAND_COLORS.muted} />;
    if (status === 'DELIVERED') return <CheckCheck size={14} color={BRAND_COLORS.muted} />;
    return <CheckCheck size={14} color={BRAND_COLORS.biroBlue} />;
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: name ? decodeURIComponent(name) : 'Chat' }} />

      <FlashList
        data={messages}
        estimatedItemSize={64}
        keyExtractor={(m) => m.clientMsgId}
        contentContainerStyle={{ padding: 14 }}
        renderItem={({ item }) => {
          const isMine = item.senderId === myUserId;
          return (
            <View style={[styles.bubble, isMine ? styles.mine : styles.theirs]}>
              <Text style={styles.body}>{item.body}</Text>
              <View style={styles.meta}>
                <Text style={styles.time}>
                  {new Date(item.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
                {isMine && renderTick(item.status)}
              </View>
            </View>
          );
        }}
      />

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={(val) => {
            setDraft(val);
            if (id) syncEngine.emitTyping(id, val.trim().length > 0);
          }}
          placeholder="Type a message..."
          style={styles.input}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={() => void handleSend()}>
          <Send size={18} color={BRAND_COLORS.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_COLORS.canvas },
  bubble: {
    maxWidth: '80%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
  },
  mine: {
    alignSelf: 'flex-end',
    backgroundColor: BRAND_COLORS.biroBlueSoft,
    borderColor: '#C7DCFA',
  },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: BRAND_COLORS.white,
    borderColor: BRAND_COLORS.border,
  },
  body: { fontSize: 15, color: BRAND_COLORS.ink },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  time: { fontSize: 11, color: BRAND_COLORS.muted },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: BRAND_COLORS.white,
    borderTopWidth: 1,
    borderTopColor: BRAND_COLORS.border,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: BRAND_COLORS.canvas,
    borderWidth: 1,
    borderColor: BRAND_COLORS.border,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.biroBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
