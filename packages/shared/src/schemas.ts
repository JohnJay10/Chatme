import { z } from 'zod';

export const CHATME_BRAND = {
  name: 'ChatMe',
  primaryColor: '#0E4DA4',
  primaryDark: '#093575',
  primaryLight: '#EBF2FC',
  white: '#FFFFFF',
  inkMuted: '#475569',
} as const;

export const FIELD_LIMITS = {
  uidMax: 128,
  displayNameMax: 80,
  aboutMax: 160,
  photoUrlMax: 1024,
  messageBodyMax: 4000,
  fcmTokenMax: 512,
  contactBatchMax: 200,
} as const;

export const idRegex = /^[a-zA-Z0-9_-]+$/;

export const PrivacyVisibilitySchema = z.enum(['everyone', 'contacts', 'nobody']);
export type PrivacyVisibility = z.infer<typeof PrivacyVisibilitySchema>;

export const PlatformSchema = z.enum(['ANDROID', 'IOS', 'WEB']);
export type Platform = z.infer<typeof PlatformSchema>;

export const MessageDeliveryStatusSchema = z.enum(['PENDING', 'SENT', 'DELIVERED', 'READ']);
export type MessageDeliveryStatus = z.infer<typeof MessageDeliveryStatusSchema>;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(FIELD_LIMITS.displayNameMax),
  about: z.string().trim().max(FIELD_LIMITS.aboutMax).optional(),
  photoUrl: z.string().trim().max(FIELD_LIMITS.photoUrlMax).optional(),
  privacyLastSeen: PrivacyVisibilitySchema.optional(),
  privacyReadReceipts: z.boolean().optional(),
});

export const ContactSyncRequestSchema = z.object({
  emailHashes: z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1).max(FIELD_LIMITS.contactBatchMax),
});

export const SendMessageSchema = z.object({
  clientMsgId: z.string().min(1).max(FIELD_LIMITS.uidMax).regex(idRegex),
  conversationId: z.string().min(1).max(FIELD_LIMITS.uidMax).regex(idRegex),
  senderDeviceId: z.string().min(1).max(FIELD_LIMITS.uidMax).regex(idRegex),
  recipientUid: z.string().min(1).max(FIELD_LIMITS.uidMax).regex(idRegex),
  type: z.literal('TEXT'),
  body: z.string().trim().min(1).max(FIELD_LIMITS.messageBodyMax),
  encryptionVersion: z.literal(0),
});

export type SendMessagePayload = z.infer<typeof SendMessageSchema>;

export const DeviceRegisterSchema = z.object({
  deviceId: z.string().min(1).max(FIELD_LIMITS.uidMax).regex(idRegex),
  deviceName: z.string().trim().min(1).max(FIELD_LIMITS.displayNameMax),
  platform: PlatformSchema,
  fcmToken: z.string().max(FIELD_LIMITS.fcmTokenMax).optional(),
});
