import { firebaseAdmin } from '../config/firebase.js';
import { prisma } from '../config/prisma.js';

export async function sendOfflineMessagePush(params: {
  recipientUserId: string;
  senderName: string;
  conversationId: string;
  messageId: string;
  previewText: string;
}): Promise<void> {
  const devices = await prisma.device.findMany({
    where: {
      userId: params.recipientUserId,
      revokedAt: null,
      fcmToken: { not: null },
    },
    select: { fcmToken: true },
  });

  const tokens = devices
    .map((d) => d.fcmToken)
    .filter((t): t is string => Boolean(t));

  if (tokens.length === 0) return;

  try {
    await firebaseAdmin.messaging().sendEachForMulticast({
      tokens,
      android: {
        priority: 'high',
      },
      data: {
        type: 'NEW_MESSAGE',
        conversationId: params.conversationId,
        messageId: params.messageId,
        senderName: params.senderName,
        body: params.previewText.slice(0, 200),
      },
      notification: {
        title: params.senderName,
        body: params.previewText.slice(0, 140),
      },
    });
  } catch (err) {
    console.warn('FCM push skipped or failed:', err instanceof Error ? err.message : err);
  }
}
