import auth from '@react-native-firebase/auth';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { configureGoogleSignIn } from '../services/auth';
import { registerPushNotifications } from '../services/notifications';
import { syncEngine } from '../services/syncEngine';
import { BRAND_COLORS } from '../theme/colors';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    configureGoogleSignIn();
    const unsubAuth = auth().onAuthStateChanged((user) => {
      setSignedIn(Boolean(user));
      setReady(true);
      if (user) {
        void registerPushNotifications();
        void syncEngine.start();
      }
    });
    return unsubAuth;
  }, []);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" backgroundColor={BRAND_COLORS.biroBlue} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: BRAND_COLORS.biroBlue },
          headerTintColor: BRAND_COLORS.white,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      </Stack>
      {!signedIn && <Redirect href="/login" />}
    </>
  );
}
