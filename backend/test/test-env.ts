import { tmpdir } from 'node:os';
import path from 'node:path';

/** Complete, valid environment for tests. Uses its own database and Redis index. */
export const TEST_ENV = {
  NODE_ENV: 'test',
  APP_PUBLIC_URL: 'http://localhost:3000',
  FRONTEND_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://football:football@localhost:5433/football_test',
  // `npm run check` keeps the machine busy, so Prisma's default 5-second wait is too short.
  DIRECT_URL: 'postgresql://football:football@127.0.0.1:5433/football_test?connect_timeout=30',
  REDIS_URL: 'redis://localhost:6380/1',
  JWT_ACCESS_SECRET: 'test-access-secret-'.padEnd(32, 'a'),
  JWT_REFRESH_SECRET: 'test-refresh-secret-'.padEnd(32, 'b'),
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  PAYMENT_PROVIDER: 'fake',
  MAPS_PROVIDER: 'fake',
  SMS_PROVIDER: 'fake',
  WEATHER_PROVIDER: 'fake',
  STORAGE_PROVIDER: 'local',
  UPLOAD_DIR: path.join(tmpdir(), 'football-test-uploads'),
  // Lets each test use its own client IP through X-Forwarded-For.
  TRUST_PROXY_HOPS: '1',
} satisfies NodeJS.ProcessEnv;
