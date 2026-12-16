import auth from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEVICE_KEY_STORAGE = 'chatme_device_key_v1';
const USER_ID_STORAGE = 'chatme_server_user_id_v1';

export function configureGoogleSignIn(): void {
  const webClientId = Constants.expoConfig?.extra?.webClientId as string | undefined;
  GoogleSignin.configure({
    webClientId,
  });
}

export async function getOrCreateDeviceKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DEVICE_KEY_STORAGE);
  if (existing) return existing;
  const generated = `${Platform.OS}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  await SecureStore.setItemAsync(DEVICE_KEY_STORAGE, generated);
  return generated;
}

export async function getApiBaseUrl(): Promise<string> {
  return (Constants.expoConfig?.extra?.apiUrl as string) || 'http://10.0.2.2:4000';
}

export async function signInWithGoogleAndRegisterDevice(fcmToken?: string | null): Promise<{
  idToken: string;
  serverUser: { id: string; displayName: string; email: string; about?: string };
}> {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const signInResult = await GoogleSignin.signIn();
  const idTokenGoogle = signInResult.data?.idToken;
  if (!idTokenGoogle) {
    throw new Error('Google Sign-In did not return an ID token.');
  }

  const credential = auth.GoogleAuthProvider.credential(idTokenGoogle);
  const userCred = await auth().signInWithCredential(credential);
  const firebaseIdToken = await userCred.user.getIdToken();
  const deviceKey = await getOrCreateDeviceKey();
  const apiUrl = await getApiBaseUrl();

  const res = await fetch(`${apiUrl}/api/v1/auth/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({
      deviceKey,
      deviceName: `${Platform.OS.toUpperCase()} ChatMe`,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      ...(fcmToken ? { fcmToken } : {}),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Session registration failed (${res.status})`);
  }

  const data = await res.json();
  await SecureStore.setItemAsync(USER_ID_STORAGE, data.user.id);
  return { idToken: firebaseIdToken, serverUser: data.user };
}

export async function getSavedServerUserId(): Promise<string | null> {
  return SecureStore.getItemAsync(USER_ID_STORAGE);
}

export async function getFreshFirebaseIdToken(): Promise<string | null> {
  const current = auth().currentUser;
  if (!current) return null;
  return current.getIdToken();
}

export async function signOutMobile(): Promise<void> {
  await GoogleSignin.signOut().catch(() => undefined);
  await auth().signOut();
  await SecureStore.deleteItemAsync(USER_ID_STORAGE);
}
