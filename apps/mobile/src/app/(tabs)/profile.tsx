import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { getApiBaseUrl, getFreshFirebaseIdToken, signOutMobile } from '../../services/auth';
import { BRAND_COLORS } from '../../theme/colors';

export default function ProfileTabScreen() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [about, setAbout] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const token = await getFreshFirebaseIdToken();
      if (!token) return;
      const apiUrl = await getApiBaseUrl();
      const res = await fetch(`${apiUrl}/api/v1/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      if (res?.ok) {
        const data = await res.json();
        setDisplayName(data.user?.displayName || '');
        setAbout(data.user?.about || '');
      }
    })();
  }, []);

  const handleSave = async () => {
    const token = await getFreshFirebaseIdToken();
    const apiUrl = await getApiBaseUrl();
    const res = await fetch(`${apiUrl}/api/v1/users/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ displayName, about }),
    });
    if (res.ok) setSavedMsg('Profile saved');
  };

  const handleLogout = async () => {
    await signOutMobile();
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Display Name</Text>
      <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} />

      <Text style={styles.label}>About</Text>
      <TextInput value={about} onChangeText={setAbout} style={styles.input} />

      {savedMsg && <Text style={styles.saved}>{savedMsg}</Text>}

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveText}>Save Profile</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_COLORS.white, padding: 20 },
  label: { fontSize: 13, fontWeight: '700', color: BRAND_COLORS.ink, marginBottom: 6, marginTop: 12 },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: BRAND_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: BRAND_COLORS.canvas,
  },
  saved: { marginTop: 12, color: BRAND_COLORS.biroBlue, fontWeight: '600' },
  saveBtn: {
    marginTop: 20,
    height: 48,
    borderRadius: 12,
    backgroundColor: BRAND_COLORS.biroBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { color: BRAND_COLORS.white, fontWeight: '700', fontSize: 15 },
  logoutBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BRAND_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: { color: '#B91C1C', fontWeight: '700', fontSize: 15 },
});
