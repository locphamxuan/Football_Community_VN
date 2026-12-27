import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { RedisService } from '../../src/redis/redis.service.js';
import { createApp } from './create-app.js';

describe('infrastructure', () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    app = await createApp();
  });
  afterEach(async () => {
    await app.close();
  });

  it('reports healthy Postgres and Redis', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ postgres: 'up', redis: 'up' });
  });

  it('returns 503 and names the failing service', async () => {
    app.get(RedisService).client.disconnect();
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      details: { postgres: 'up', redis: 'down' },
    });
  });

  it('reconnects after Postgres drops the connection, as Neon does during maintenance', async () => {
    const prisma = app.get(PrismaService);
    const [row] = await prisma.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
    const killer = await createApp();
    try {
      await killer.get(PrismaService).$queryRaw`SELECT pg_terminate_backend(${row?.pid}::int)`;
    } finally {
      await killer.close();
    }
    await expect
      .poll(async () => (await request(app.getHttpServer()).get('/health')).status)
      .toBe(200);
  });

  it('has the extension needed to prevent overlapping bookings', async () => {
    const rows = await app.get(PrismaService)
      .$queryRaw`SELECT 1 FROM pg_extension WHERE extname = 'btree_gist'`;
    expect(rows).toHaveLength(1);
  });

  it('documents every endpoint in OpenAPI', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    const { paths } = res.body as { paths: Record<string, Record<string, { summary?: string }>> };
    const undocumented = Object.entries(paths).flatMap(([path, methods]) =>
      Object.entries(methods)
        .filter(([, operation]) => !operation.summary)
        .map(([method]) => `${method} ${path}`),
    );
    expect(Object.keys(paths)).toContain('/api/v1/owner/venue');
    expect(undocumented).toEqual([]);
  });
});
