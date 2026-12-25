/** Complete, valid environment for tests. Uses its own database and Redis index. */
export const TEST_ENV = {
  NODE_ENV: 'test',
  APP_PUBLIC_URL: 'http://localhost:3000',
  FRONTEND_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://football:football@localhost:5433/football_test',
  DIRECT_URL: 'postgresql://football:football@localhost:5433/football_test',
  REDIS_URL: 'redis://localhost:6380/1',
  JWT_ACCESS_SECRET: 'test-access-secret-'.padEnd(32, 'a'),
  JWT_REFRESH_SECRET: 'test-refresh-secret-'.padEnd(32, 'b'),
  DATA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  PAYMENT_PROVIDER: 'fake',
  MAPS_PROVIDER: 'fake',
  SMS_PROVIDER: 'fake',
  WEATHER_PROVIDER: 'fake',
  STORAGE_PROVIDER: 'local',
} satisfies NodeJS.ProcessEnv;
