import type { Request, Response } from 'express';
import { z } from 'zod';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth.ts';

const smsSchema = z.object({
  recipientPhone: z
    .string()
    .trim()
    .min(7, 'Enter a valid phone number.')
    .max(24)
    .regex(/^\+?[0-9\s\-()]+$/, 'Phone number may only contain digits, +, spaces, and dashes.'),
  message: z.string().trim().min(3, 'Enter a brief alert message.').max(300),
  urgency: z.enum(['normal', 'urgent', 'safety']).default('urgent'),
});

export async function smsFallbackHandler(req: Request, res: Response): Promise<void> {
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) {
    const authUser = await verifyFirebaseIdToken(bearer);
    if (!authUser) {
      res.status(401).json({ ok: false, error: 'Invalid authentication token.' });
      return;
    }
  }

  const parsed = smsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid SMS fallback request.',
    });
    return;
  }

  const termiiKey = process.env.TERMII_API_KEY?.trim();
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();

  const normalizedPhone = parsed.data.recipientPhone.replace(/[\s\-()]/g, '');

  // Honestly report when no SMS gateway is configured on the server.
  if (!termiiKey && !(twilioSid && twilioToken && twilioFrom)) {
    res.status(200).json({
      ok: true,
      mode: 'unconfigured',
      provider: 'none',
      sent: false,
      recipientPhone: normalizedPhone,
      message:
        'No SMS gateway is configured on this server yet. Add TERMII_API_KEY or Twilio credentials to enable live SMS fallback, or copy this alert draft to send manually.',
    });
    return;
  }

  try {
    if (termiiKey) {
      const response = await fetch('https://api.ng.termii.com/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: normalizedPhone.replace(/^\+/, ''),
          from: 'ChatMe',
          sms: parsed.data.message,
          type: 'plain',
          channel: 'generic',
          api_key: termiiKey,
        }),
      });
      if (!response.ok) {
        res.status(502).json({
          ok: false,
          mode: 'live',
          provider: 'termii',
          sent: false,
          error: 'SMS provider rejected the delivery request.',
        });
        return;
      }
      res.status(200).json({
        ok: true,
        mode: 'live',
        provider: 'termii',
        sent: true,
        recipientPhone: normalizedPhone,
        message: 'Critical alert handed off to Termii SMS gateway.',
      });
      return;
    }

    const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`, 'utf8').toString('base64');
    const body = new URLSearchParams({
      To: normalizedPhone,
      From: twilioFrom as string,
      Body: parsed.data.message,
    });
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid as string)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      },
    );
    if (!response.ok) {
      res.status(502).json({
        ok: false,
        mode: 'live',
        provider: 'twilio',
        sent: false,
        error: 'SMS provider rejected the delivery request.',
      });
      return;
    }
    res.status(200).json({
      ok: true,
      mode: 'live',
      provider: 'twilio',
      sent: true,
      recipientPhone: normalizedPhone,
      message: 'Critical alert handed off to Twilio SMS gateway.',
    });
  } catch {
    res.status(502).json({
      ok: false,
      mode: 'live',
      provider: termiiKey ? 'termii' : 'twilio',
      sent: false,
      error: 'Could not reach the SMS gateway. Copy the draft to send manually.',
    });
  }
}
