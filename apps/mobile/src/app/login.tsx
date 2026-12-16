import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { registerPushNotifications } from '../services/notifications';
import { signInWithGoogleAndRegisterDevice } from '../services/auth';
import { BRAND_COLORS } from '../theme/colors';

export default function LoginScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const fcmToken = await registerPushNotifications().catch(() => null);
      await signInWithGoogleAndRegisterDevice(fcmToken);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} />
        <Text style={styles.title}>ChatMe</Text>
        <Text style={styles.subtitle}>
          Fast, offline-first messaging in BiroBlue and white. Sign in with your Gmail account to start chatting.
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={styles.button}
          onPress={handleGoogleSignIn}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={BRAND_COLORS.white} />
          ) : (
            <Text style={styles.buttonText}>Continue with Google</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BRAND_COLORS.canvas,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: BRAND_COLORS.white,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: BRAND_COLORS.border,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: BRAND_COLORS.biroBlue,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: BRAND_COLORS.muted,
    textAlign: 'center',
    marginBottom: 24,
  },
  error: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  button: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    backgroundColor: BRAND_COLORS.biroBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: BRAND_COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
});
