import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { loadSampleData, SAMPLE_PASSWORD } from '../../src/sample-data.js';
import { Client, type Session } from './client.js';
import { createApp } from './create-app.js';

describe('sample data', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
    await loadSampleData(app);
  });
  afterAll(async () => {
    await app.close();
  });

  const signIn = async (email: string): Promise<Client> => {
    const client = new Client(app);
    const credentials = { email, password: SAMPLE_PASSWORD };
    const res = await client.send('post', '/auth/login', credentials).expect(200);
    client.token = (res.body as Session).accessToken;
    return client;
  };

  it.each([
    ['admin@gmail.com', 'ADMIN'],
    ['owner@gmail.com', 'OWNER'],
    [' User@Gmail.com ', 'USER'],
  ])('signs in %s, who can read their own account', async (email, role) => {
    const client = await signIn(email);
    const me = await client.send('get', '/me').expect(200);
    expect(me.body).toMatchObject({ email: email.trim().toLowerCase(), role });
  });

  it('gives the owner a complete, visible venue that guests can open', async () => {
    const owner = await signIn('owner@gmail.com');
    const res = await owner.send('get', '/owner/venue').expect(200);
    expect(res.body).toMatchObject({ isVisible: true, missing: [] });
    const { id } = res.body as { id: string };
    await new Client(app).send('get', `/venues/${id}`).expect(200);
  });

  it('changes nothing when it runs again', async () => {
    const prisma = app.get(PrismaService);
    const owner = { venue: { owner: { email: 'owner@gmail.com' } } };
    const before = await prisma.booking.count({ where: { pitch: owner } });
    await loadSampleData(app);
    expect(before).toBeGreaterThan(0);
    expect(await prisma.booking.count({ where: { pitch: owner } })).toBe(before);
  });
});
