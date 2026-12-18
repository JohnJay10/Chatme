// Web Crypto utilities for 1-to-1 End-to-End Encryption (ECDH P-256 + AES-GCM-256)
// and salted PBKDF2/SHA-256 PIN verification for App Lock & Hidden Chats.

export interface EncryptedEnvelope {
  v: 1;
  iv: string;
  ct: string;
  senderPubJwk: JsonWebKey;
}

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('Web Crypto SubtleCrypto is unavailable in this environment.');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function generateIdentityKeyPair(): Promise<{
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
}> {
  const subtle = getSubtle();
  const kp = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits'],
  );
  const [publicKeyJwk, privateKeyJwk] = await Promise.all([
    subtle.exportKey('jwk', kp.publicKey),
    subtle.exportKey('jwk', kp.privateKey),
  ]);
  return { publicKeyJwk, privateKeyJwk };
}

export async function computeKeyFingerprint(
  pubKeyA: JsonWebKey,
  pubKeyB: JsonWebKey,
): Promise<string> {
  const subtle = getSubtle();
  const normA = `${pubKeyA.x || ''}:${pubKeyA.y || ''}`;
  const normB = `${pubKeyB.x || ''}:${pubKeyB.y || ''}`;
  const ordered = [normA, normB].sort().join('|');
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(ordered));
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 10)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return hex.match(/.{1,4}/g)?.join(' ') || hex;
}

async function deriveSharedAesKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey,
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const [privKey, pubKey] = await Promise.all([
    subtle.importKey(
      'jwk',
      myPrivateKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveKey'],
    ),
    subtle.importKey(
      'jwk',
      peerPublicKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      [],
    ),
  ]);

  return subtle.deriveKey(
    { name: 'ECDH', public: pubKey },
    privKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptDirectMessage(
  plaintext: string,
  myPrivateKeyJwk: JsonWebKey,
  myPublicKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey,
): Promise<string> {
  const subtle = getSubtle();
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  const envelope: EncryptedEnvelope = {
    v: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ciphertext)),
    senderPubJwk: myPublicKeyJwk,
  };
  return `E2EE:v1:${JSON.stringify(envelope)}`;
}

export async function decryptDirectMessage(
  payload: string,
  myPrivateKeyJwk: JsonWebKey,
  fallbackPeerPublicKeyJwk?: JsonWebKey,
): Promise<string> {
  if (!payload.startsWith('E2EE:v1:')) return payload;
  const subtle = getSubtle();
  const jsonPart = payload.slice('E2EE:v1:'.length);
  const envelope = JSON.parse(jsonPart) as EncryptedEnvelope;
  const pubJwk = fallbackPeerPublicKeyJwk || envelope.senderPubJwk;
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, pubJwk);
  const ivBytes = base64ToBytes(envelope.iv);
  const ctBytes = base64ToBytes(envelope.ct);
  const plainBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(ivBytes) },
    aesKey,
    toArrayBuffer(ctBytes),
  );
  return new TextDecoder().decode(plainBuf);
}

export async function hashPinWithSalt(pin: string, existingSaltHex?: string): Promise<{
  saltHex: string;
  hashHex: string;
}> {
  const subtle = getSubtle();
  const cleanPin = pin.trim();
  if (!/^\d{4,8}$/.test(cleanPin)) {
    throw new Error('PIN must be 4 to 8 numeric digits.');
  }
  const saltBytes = existingSaltHex
    ? new Uint8Array(existingSaltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)))
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(cleanPin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations: 60_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  const hashHex = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return { saltHex, hashHex };
}

export async function verifyPinAgainstHash(
  pin: string,
  saltHex: string,
  expectedHashHex: string,
): Promise<boolean> {
  if (!/^\d{4,8}$/.test(pin.trim()) || !saltHex || !expectedHashHex) return false;
  const { hashHex } = await hashPinWithSalt(pin, saltHex);
  if (hashHex.length !== expectedHashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < hashHex.length; i++) {
    diff |= hashHex.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
}
