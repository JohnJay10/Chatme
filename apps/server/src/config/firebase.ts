import admin from 'firebase-admin';
import { env } from './env.js';

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
  });
}

export const firebaseAdmin = admin;

export async function verifyFirebaseToken(idToken: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}> {
  const decoded = await firebaseAdmin.auth().verifyIdToken(idToken, true);
  if (!decoded.email || !decoded.email_verified) {
    throw new Error('Verified Google email is required.');
  }
  return {
    uid: decoded.uid,
    email: decoded.email.toLowerCase(),
    emailVerified: true,
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
    picture: typeof decoded.picture === 'string' ? decoded.picture : undefined,
  };
}
