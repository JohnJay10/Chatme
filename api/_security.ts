import crypto from 'node:crypto';
import net from 'node:net';

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrBlockedIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === '::' || norm === '::1') return true;
  if (norm.startsWith('fc') || norm.startsWith('fd')) return true; // ULA fc00::/7
  if (norm.startsWith('fe80:') || norm.startsWith('fe9') || norm.startsWith('fea') || norm.startsWith('feb')) {
    return true; // link-local fe80::/10
  }
  if (norm.startsWith('::ffff:')) {
    const v4 = norm.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isPrivateOrBlockedIpv4(v4);
  }
  return false;
}

export function validateSafeWebhookUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { ok: false, error: 'Webhook URL must be between 1 and 2048 characters.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Malformed webhook URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// webhook URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Webhook URLs cannot contain embedded credentials.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) {
    return { ok: false, error: 'Webhook URL hostname is missing.' };
  }

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return { ok: false, error: 'Local and internal hostnames are blocked for webhook delivery.' };
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4 && isPrivateOrBlockedIpv4(host)) {
    return { ok: false, error: 'Private or loopback IPv4 addresses are blocked for webhook delivery.' };
  }
  if (ipVersion === 6 && isPrivateOrBlockedIpv6(host)) {
    return { ok: false, error: 'Private or loopback IPv6 addresses are blocked for webhook delivery.' };
  }

  return { ok: true, url: parsed };
}

export function hashApiKeyToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function verifyScopedApiKeyToken(
  providedToken: string | undefined,
  requiredScope: string,
  registeredKeys: Array<{ keyHash: string; scopes: string[]; revoked?: boolean }>,
): boolean {
  if (!providedToken || !providedToken.startsWith('cm_live_')) return false;
  const candidateHash = hashApiKeyToken(providedToken);
  const candidateBuf = Buffer.from(candidateHash, 'hex');

  for (const key of registeredKeys) {
    if (key.revoked || !Array.isArray(key.scopes)) continue;
    if (!key.scopes.includes(requiredScope)) continue;
    try {
      const targetBuf = Buffer.from(key.keyHash, 'hex');
      if (
        candidateBuf.length === targetBuf.length &&
        crypto.timingSafeEqual(candidateBuf, targetBuf)
      ) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

export function signWebhookPayload(payloadJson: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payloadJson).digest('hex');
}
