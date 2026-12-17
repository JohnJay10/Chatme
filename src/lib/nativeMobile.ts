import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type AuthProvider,
} from 'firebase/auth';

export function isNativeMobileApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getMobilePlatformName(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export async function initNativeMobileShell(): Promise<void> {
  if (!isNativeMobileApp()) return;
  try {
    if (getMobilePlatformName() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#0E4DA4' }).catch(() => undefined);
      await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    }
    await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
  } catch {
    // Ignore on platforms without StatusBar plugin
  }
  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Ignore if splash screen already hidden
  }
}

export function registerNativeBackButton(onBackPressed: () => boolean): () => void {
  if (!isNativeMobileApp()) return () => {};
  let removed = false;
  let removeFn: (() => Promise<void>) | null = null;

  void CapApp.addListener('backButton', () => {
    const handled = onBackPressed();
    if (!handled) {
      void CapApp.exitApp().catch(() => undefined);
    }
  }).then((listener) => {
    if (removed) {
      void listener.remove().catch(() => undefined);
    } else {
      removeFn = () => listener.remove();
    }
  });

  return () => {
    removed = true;
    if (removeFn) {
      void removeFn().catch(() => undefined);
    }
  };
}

export async function signInWithGoogleNativeOrWeb(
  auth: Auth,
  googleProvider: AuthProvider,
): Promise<void> {
  if (isNativeMobileApp()) {
    let result;
    try {
      result = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: true,
      });
    } catch (credErr) {
      const msg = (credErr instanceof Error ? credErr.message : String(credErr || '')).toLowerCase();
      const wasCanceled =
        msg.includes('canceled') ||
        msg.includes('cancelled') ||
        msg.includes('user_canceled');
      if (wasCanceled) {
        throw credErr;
      }
      // Android Credential Manager commonly throws "[16] Account reauth failed." on cached
      // accounts or certain OEM devices; fall back to the classic Google Sign-In chooser.
      result = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
      });
    }
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw new Error('Google Sign-In did not return an ID token.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    await signInWithCredential(auth, credential);
    return;
  }

  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    throw err;
  }
}

export async function signOutNativeIfNeeded(): Promise<void> {
  if (!isNativeMobileApp()) return;
  await FirebaseAuthentication.signOut().catch(() => undefined);
}
