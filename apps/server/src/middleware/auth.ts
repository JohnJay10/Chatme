import type { NextFunction, Request, Response } from 'express';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import { verifyFirebaseToken } from '../config/firebase.js';
import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    firebaseUid: string;
    email: string;
    displayName: string;
  };
}

const apiLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: 'rl_api',
  points: 120,
  duration: 60,
});

export function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function rateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const key = req.ip || 'unknown';
    await apiLimiter.consume(key);
    next();
  } catch {
    res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }
}

export async function requireFirebaseUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: 'Missing Authorization Bearer token' });
      return;
    }
    const decoded = await verifyFirebaseToken(token);
    const dbUser = await prisma.user.findUnique({
      where: { firebaseUid: decoded.uid },
      select: { id: true, firebaseUid: true, email: true, displayName: true, isBanned: true },
    });

    if (!dbUser) {
      res.status(401).json({ error: 'Account not initialized. Call POST /api/v1/auth/session first.' });
      return;
    }
    if (dbUser.isBanned) {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }

    req.user = {
      id: dbUser.id,
      firebaseUid: dbUser.firebaseUid,
      email: dbUser.email,
      displayName: dbUser.displayName,
    };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Unauthorized',
    });
  }
}
