import messaging from '@react-native-firebase/messaging';
import { getApiBaseUrl, getFreshFirebaseIdToken, getOrCreateDeviceKey } from './auth';

export async function registerPushNotifications(): Promise<string | null> {
  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (!enabled) return null;

  const token = await messaging().getToken();
  const idToken = await getFreshFirebaseIdToken();
  if (token && idToken) {
    const apiUrl = await getApiBaseUrl();
    const deviceKey = await getOrCreateDeviceKey();
    await fetch(`${apiUrl}/api/v1/devices/me/push-token`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ deviceKey, fcmToken: token }),
    }).catch(() => undefined);
  }
  return token;
}

messaging().setBackgroundMessageHandler(async (remoteMessage) => {
  // Background FCM wake handler for Transsion/Android OEM battery savers
  console.log('ChatMe background push received:', remoteMessage.messageId);
});
