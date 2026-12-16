import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  FIREBASE_PROJECT_ID: z.string().min(1).default('gen-lang-client-0251649302'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:8081'),
});

export const env = EnvSchema.parse(process.env);
export const allowedOrigins = env.ALLOWED_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
