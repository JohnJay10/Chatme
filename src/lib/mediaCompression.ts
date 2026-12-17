import type { MessageType } from './chatLogic';

export interface PreparedMediaPayload {
  type: Exclude<MessageType, 'TEXT'>;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  compressedBytes: number;
  originalBytes: number;
  durationSec?: number;
}

export const INLINE_ATTACHMENT_MAX_CHARS = 450_000;
export const MAX_INLINE_DATA_URL_LENGTH = INLINE_ATTACHMENT_MAX_CHARS;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB uncompressed original photo limit
const MAX_MEDIA_BYTES = 520_000;

export function splitDataUrlIntoChunks(
  dataUrl: string,
  chunkSize = INLINE_ATTACHMENT_MAX_CHARS,
): string[] {
  if (!dataUrl) return [];
  const safeSize = Math.max(1024, chunkSize);
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += safeSize) {
    chunks.push(dataUrl.slice(i, i + safeSize));
  }
  return chunks;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((base64Len * 3) / 4);
}

export function inferImageMimeFromName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  return 'image/jpeg';
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file payload.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed reading file.'));
    reader.readAsDataURL(blob);
  });
}

function readVideoDuration(src: string): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? Math.round(video.duration) : 0;
      resolve(dur);
    };
    video.onerror = () => resolve(0);
    video.src = src;
  });
}

/**
 * Preserves the exact original photo without resizing or compression loss.
 * Normalizes missing mobile MIME headers so <img> renders reliably across Android & iOS.
 */
export async function prepareOriginalImageFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(
      `Photo is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Uncompressed photos up to 10 MB are supported.`,
    );
  }

  let dataUrl = await blobToDataUrl(file);
  const resolvedMime =
    file.type && file.type.startsWith('image/')
      ? file.type
      : inferImageMimeFromName(file.name || 'photo.jpg');

  // Some mobile browsers emit data:application/octet-stream or data:;base64 when file.type is blank
  const base64Idx = dataUrl.indexOf(';base64,');
  if (base64Idx !== -1 && !dataUrl.startsWith('data:image/')) {
    dataUrl = `data:${resolvedMime}${dataUrl.slice(base64Idx)}`;
  }

  const byteSize = file.size || estimateDataUrlBytes(dataUrl);
  return {
    type: 'IMAGE',
    dataUrl,
    mimeType: resolvedMime,
    fileName: file.name.slice(0, 180) || 'photo.jpg',
    compressedBytes: byteSize,
    originalBytes: byteSize,
  };
}

export const prepareImageFile = prepareOriginalImageFile;

export async function prepareVideoFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `Video is ${Math.round(file.size / 1024)} KB. Inline video clips are capped at 500 KB (about 5–10s).`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > 720_000) {
    throw new Error('Encoded video exceeds 500 KB inline sync limit.');
  }
  const durationSec = await readVideoDuration(dataUrl);
  return {
    type: 'VIDEO',
    dataUrl,
    mimeType: file.type || 'video/mp4',
    fileName: file.name.slice(0, 180) || 'clip.mp4',
    compressedBytes: file.size,
    originalBytes: file.size,
    durationSec,
  };
}

export async function prepareDocumentFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `Document is ${Math.round(file.size / 1024)} KB. Inline document sharing is capped at 500 KB.`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > 720_000) {
    throw new Error('Encoded document exceeds 500 KB inline sync limit.');
  }
  return {
    type: 'DOCUMENT',
    dataUrl,
    mimeType: file.type || 'application/octet-stream',
    fileName: file.name.slice(0, 180) || 'document',
    compressedBytes: file.size,
    originalBytes: file.size,
  };
}

export async function prepareVoiceBlob(blob: Blob, durationSec: number): Promise<PreparedMediaPayload> {
  if (blob.size > MAX_MEDIA_BYTES) {
    throw new Error('Voice note exceeded 500 KB limit. Keep voice notes under 60 seconds.');
  }
  const dataUrl = await blobToDataUrl(blob);
  const mime = blob.type || 'audio/webm';
  const ext = mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac') ? 'm4a' : 'webm';
  return {
    type: 'VOICE',
    dataUrl,
    mimeType: mime,
    fileName: `voice_${Date.now()}.${ext}`,
    compressedBytes: blob.size,
    originalBytes: blob.size,
    durationSec: Math.max(1, Math.round(durationSec)),
  };
}
