import path from 'node:path';
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const booleanFromString = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return fallback;
      return val.toLowerCase() === 'true' || val === '1';
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default('postgresql://postgres:postgres@localhost:5432/krikbuzz_live?schema=public'),
  JWT_SECRET: z.string().min(12).default('dev-only-jwt-secret-change-in-production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
  DEMO_MATCH_ID: z.string().default('demo'),
  SIMULATOR_ENABLED: booleanFromString(true),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(30000).default(2500),
  SIMULATOR_OVERS_PER_INNINGS: z.coerce.number().int().min(2).max(50).default(20),
  SIMULATOR_RESTART_DELAY_MS: z.coerce.number().int().min(500).max(60000).default(6000),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  REDIS_URL: z.string().optional().default(''),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@krikbuzz.live'),
  SEED_ADMIN_PASSWORD: z.string().min(8).default('AdminPassword123!'),
  SEED_ADMIN_NAME: z.string().default('Match Admin'),
  SEED_FAN_EMAIL: z.string().email().default('fan@krikbuzz.live'),
  SEED_FAN_PASSWORD: z.string().min(8).default('FanPassword123!'),
  SEED_FAN_NAME: z.string().default('Rohit Fan'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only-')) {
  console.warn('[SECURITY WARNING] JWT_SECRET is using the default dev placeholder in production. Set a strong secret!');
}
