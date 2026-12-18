import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashApiKeyToken,
  signWebhookPayload,
  validateSafeWebhookUrl,
  verifyScopedApiKeyToken,
} from './_security';

test('validateSafeWebhookUrl blocks localhost, link-local metadata, private CIDRs, and bad schemes', () => {
  assert.equal(validateSafeWebhookUrl('https://hooks.slack.com/services/T0/B0/XYZ').ok, true);
  assert.equal(validateSafeWebhookUrl('http://localhost:3000/hook').ok, false);
  assert.equal(validateSafeWebhookUrl('http://127.0.0.1/hook').ok, false);
  assert.equal(validateSafeWebhookUrl('http://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validateSafeWebhookUrl('http://10.0.0.8/internal').ok, false);
  assert.equal(validateSafeWebhookUrl('http://192.168.1.12/admin').ok, false);
  assert.equal(validateSafeWebhookUrl('http://172.16.5.4/hook').ok, false);
  assert.equal(validateSafeWebhookUrl('http://[::1]:8080/hook').ok, false);
  assert.equal(validateSafeWebhookUrl('file:///etc/passwd').ok, false);
  assert.equal(validateSafeWebhookUrl('https://user:pass@example.com/hook').ok, false);
});

test('scoped API key verification enforces scopes and revocation', () => {
  const raw = 'cm_live_abcdef0123456789abcdef0123456789';
  const hash = hashApiKeyToken(raw);
  const registry = [
    { keyHash: hash, scopes: ['read:messages', 'manage:webhooks'], revoked: false },
  ];

  assert.equal(verifyScopedApiKeyToken(raw, 'manage:webhooks', registry), true);
  assert.equal(verifyScopedApiKeyToken(raw, 'write:messages', registry), false);
  assert.equal(verifyScopedApiKeyToken('cm_live_wrong', 'manage:webhooks', registry), false);
  assert.equal(
    verifyScopedApiKeyToken(raw, 'manage:webhooks', [{ keyHash: hash, scopes: ['manage:webhooks'], revoked: true }]),
    false,
  );

  const sig = signWebhookPayload('{"ok":true}', 'secret');
  assert.equal(sig.length, 64);
});
