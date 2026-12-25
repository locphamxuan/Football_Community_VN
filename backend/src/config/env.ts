import { z } from 'zod';

const secret = z.string().min(32);
const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const PAYOS_KEYS = [
  'PAYOS_CLIENT_ID',
  'PAYOS_API_KEY',
  'PAYOS_CHECKSUM_KEY',
  'PAYOS_PAYOUT_CLIENT_ID',
  'PAYOS_PAYOUT_API_KEY',
  'PAYOS_PAYOUT_CHECKSUM_KEY',
] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_PUBLIC_URL: z.url(),
    FRONTEND_URL: z.url(),
    DATABASE_URL: postgresUrl,
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    JWT_ACCESS_SECRET: secret,
    JWT_REFRESH_SECRET: secret,
    DATA_ENCRYPTION_KEY: z
      .base64()
      .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes in base64'),
    PAYMENT_PROVIDER: z.enum(['fake', 'payos']),
    PAYOS_CLIENT_ID: z.string().optional(),
    PAYOS_API_KEY: z.string().optional(),
    PAYOS_CHECKSUM_KEY: z.string().optional(),
    PAYOS_PAYOUT_CLIENT_ID: z.string().optional(),
    PAYOS_PAYOUT_API_KEY: z.string().optional(),
    PAYOS_PAYOUT_CHECKSUM_KEY: z.string().optional(),
    MAPS_PROVIDER: z.enum(['fake', 'google']),
    GOOGLE_MAPS_API_KEY: z.string().optional(),
    SMS_PROVIDER: z.enum(['fake']),
    WEATHER_PROVIDER: z.enum(['fake']),
    STORAGE_PROVIDER: z.enum(['local']),
    UPLOAD_DIR: z.string().default('uploads'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const required = [
      ...(env.PAYMENT_PROVIDER === 'payos' ? PAYOS_KEYS : []),
      ...(env.MAPS_PROVIDER === 'google' ? (['GOOGLE_MAPS_API_KEY'] as const) : []),
    ];
    for (const key of required) {
      if (env[key] === undefined) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'required by the selected provider' });
      }
    }
    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'must differ from JWT_ACCESS_SECRET',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates environment variables. Error messages name the variables but never show their values. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  // An empty line such as `PAYOS_API_KEY=` in .env means "not set".
  const provided = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(provided);
  if (result.success) return result.data;

  const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment variables:\n${problems.join('\n')}`);
}
