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

const MAX_INLINE_DATA_URL_LENGTH = 720_000;
const MAX_COMPRESSED_BYTES = 520_000;

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((base64Len * 3) / 4);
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

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
    img.src = src;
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
 * Low-data client-side image compression tuned for Nigerian mobile networks.
 * Resizes largest side to <= 1024px and steps quality until <= 220 KB.
 */
export async function compressImageFile(file: File): Promise<PreparedMediaPayload> {
  const rawUrl = await blobToDataUrl(file);
  const img = await loadImageElement(rawUrl);

  const maxSide = 1024;
  let width = img.naturalWidth || 800;
  let height = img.naturalHeight || 600;
  if (width > maxSide || height > maxSide) {
    const ratio = Math.min(maxSide / width, maxSide / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression canvas is unavailable.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const preferMime = 'image/webp';
  const fallbackMime = 'image/jpeg';
  let bestUrl = '';
  let finalMime = preferMime;

  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    let candidate = canvas.toDataURL(preferMime, quality);
    if (!candidate.startsWith(`data:${preferMime}`)) {
      candidate = canvas.toDataURL(fallbackMime, quality);
      finalMime = fallbackMime;
    } else {
      finalMime = preferMime;
    }
    bestUrl = candidate;
    if (estimateDataUrlBytes(candidate) <= 220_000 && candidate.length <= MAX_INLINE_DATA_URL_LENGTH) {
      break;
    }
  }

  // Fallback downscale pass if still large
  if (bestUrl.length > MAX_INLINE_DATA_URL_LENGTH) {
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(width * 0.6));
    smallCanvas.height = Math.max(1, Math.round(height * 0.6));
    const sCtx = smallCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      bestUrl = smallCanvas.toDataURL(fallbackMime, 0.5);
      finalMime = fallbackMime;
    }
  }

  return {
    type: 'IMAGE',
    dataUrl: bestUrl,
    mimeType: finalMime,
    fileName: file.name.slice(0, 180) || 'image.webp',
    compressedBytes: estimateDataUrlBytes(bestUrl),
    originalBytes: file.size || estimateDataUrlBytes(rawUrl),
  };
}

export async function prepareVideoFile(file: File): Promise<PreparedMediaPayload> {
  if (file.size > MAX_COMPRESSED_BYTES) {
    throw new Error(
      `Video is ${Math.round(file.size / 1024)} KB. Low-data inline video clips are capped at 500 KB (about 5–10s).`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > MAX_INLINE_DATA_URL_LENGTH) {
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
  if (file.size > MAX_COMPRESSED_BYTES) {
    throw new Error(
      `Document is ${Math.round(file.size / 1024)} KB. Inline document sharing is capped at 500 KB.`,
    );
  }
  const dataUrl = await blobToDataUrl(file);
  if (dataUrl.length > MAX_INLINE_DATA_URL_LENGTH) {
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
  if (blob.size > MAX_COMPRESSED_BYTES) {
    throw new Error('Voice note exceeded 500 KB limit. Keep voice notes under 60 seconds.');
  }
  const dataUrl = await blobToDataUrl(blob);
  return {
    type: 'VOICE',
    dataUrl,
    mimeType: blob.type || 'audio/webm',
    fileName: `voice_${Date.now()}.webm`,
    compressedBytes: blob.size,
    originalBytes: blob.size,
    durationSec: Math.max(1, Math.round(durationSec)),
  };
}
