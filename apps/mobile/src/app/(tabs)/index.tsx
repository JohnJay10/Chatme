import { FlashList } from '@shopify/flash-list';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { listConversations, type LocalConversation } from '../../db/sqlite';
import { syncEngine } from '../../services/syncEngine';
import { BRAND_COLORS } from '../../theme/colors';

export default function ChatsTabScreen() {
  const router = useRouter();
  const [chats, setChats] = useState<LocalConversation[]>([]);

  const reload = useCallback(() => {
    void listConversations().then(setChats);
  }, []);

  useFocusEffect(reload);

  useEffect(() => {
    return syncEngine.subscribe(reload);
  }, [reload]);

  return (
    <View style={styles.container}>
      <FlashList
        data={chats}
        estimatedItemSize={72}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No chats yet</Text>
            <Text style={styles.emptyText}>
              Open the Contacts tab to sync a friend&apos;s Gmail address.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push(`/chat/${item.id}?name=${encodeURIComponent(item.peerName)}`)}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {item.peerName.slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={styles.meta}>
              <Text style={styles.name} numberOfLines={1}>
                {item.peerName}
              </Text>
              <Text style={styles.preview} numberOfLines={1}>
                {item.lastMessageText || item.peerEmail}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_COLORS.white },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: BRAND_COLORS.border,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BRAND_COLORS.biroBlueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: BRAND_COLORS.biroBlue, fontWeight: '700', fontSize: 15 },
  meta: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700', color: BRAND_COLORS.ink },
  preview: { fontSize: 13, color: BRAND_COLORS.muted, marginTop: 2 },
  empty: { padding: 36, alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: BRAND_COLORS.ink, marginBottom: 6 },
  emptyText: { fontSize: 14, color: BRAND_COLORS.muted, textAlign: 'center' },
});
