import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { signInAdmin, signUp } from './client.js';
import { createApp } from './create-app.js';

const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');

describe('profile', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('lists the areas of the launch city to guests, in order', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/areas').expect(200);
    const areas = res.body as { wards: { name: string }[] }[];
    expect(areas).toHaveLength(38);
    expect(areas.flatMap(({ wards }) => wards)).toHaveLength(168);
    expect(areas.every(({ wards }) => wards.length > 0)).toBe(true);
    expect(areas[0]).toMatchObject({
      name: 'Quận 1',
      province: 'TP. Hồ Chí Minh',
      wards: [
        { name: 'Phường Bến Thành' },
        { name: 'Phường Cầu Ông Lãnh' },
        { name: 'Phường Sài Gòn' },
        { name: 'Phường Tân Định' },
      ],
    });
  });

  it('TK-04 updates name, area and position, and clears optional fields', async () => {
    const client = await signUp(app);
    const areas = await client.send('get', '/areas').expect(200);
    const areaId = (areas.body as { id: string }[])[0]?.id;
    const changes = { name: '  Nguyễn Văn A ', areaId, preferredPosition: 'GOALKEEPER' };
    const updated = await client.send('patch', '/me', changes).expect(200);
    expect(updated.body).toMatchObject({ ...changes, name: 'Nguyễn Văn A' });

    const cleared = await client.send('patch', '/me', { areaId: null }).expect(200);
    expect(cleared.body).toMatchObject({ name: 'Nguyễn Văn A', areaId: null });
  });

  it('TK-04 rejects an unknown area, an empty name and protected fields', async () => {
    const client = await signUp(app);
    const areaId = '00000000-0000-4000-8000-000000000000';
    const res = await client.send('patch', '/me', { areaId }).expect(400);
    expect(res.body).toMatchObject({ code: 'AREA_NOT_FOUND' });
    await client.send('patch', '/me', { name: null }).expect(400);
    await client.send('patch', '/me', { role: 'ADMIN' }).expect(400);
  });

  it('rejects text that the database cannot store', async () => {
    const client = await signUp(app);
    const res = await client.send('patch', '/me', { name: 'An\u0000h Ba' }).expect(400);
    expect(res.body).toMatchObject({ code: 'VALIDATION_FAILED', details: [{ field: 'name' }] });
  });

  it('TK-04 stores the avatar and removes the previous file', async () => {
    const client = await signUp(app);
    const upload = async () => {
      const res = await client.send('put', '/me/avatar').attach('file', PNG, 'a.png').expect(200);
      return new URL((res.body as { avatarUrl: string }).avatarUrl).pathname;
    };
    const server = app.getHttpServer();
    const first = await upload();
    const served = await request(server).get(first).expect(200);
    expect(served.headers).toMatchObject({
      'content-type': 'image/png',
      'x-content-type-options': 'nosniff',
    });

    const second = await upload();
    await request(server).get(first).expect(404);
    await request(server).get(second).expect(200);
  });

  it('TK-04 rejects files that are not images, too large or missing', async () => {
    const client = await signUp(app);
    const html = Buffer.from('<script>alert(1)</script>');
    const fake = await client.send('put', '/me/avatar').attach('file', html, 'a.png').expect(400);
    expect(fake.body).toMatchObject({ code: 'UNSUPPORTED_IMAGE' });
    const large = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    await client.send('put', '/me/avatar').attach('file', large, 'a.png').expect(413);
    await client.send('put', '/me/avatar').expect(400);
  });

  it('TK-05 deletes the account, erases personal data and frees the phone', async () => {
    const client = await signUp(app);
    await client.send('patch', '/me', { name: 'Người Xóa' }).expect(200);
    await app.get(PrismaService).user.update({
      where: { phone: client.e164 },
      data: { email: `${client.e164.slice(1)}@example.com` },
    });
    await client.send('delete', '/me').expect(204);

    await client.send('get', '/me').expect(401);
    await client.login().expect(401);
    const { refreshToken, user } = client.session;
    await client.send('post', '/auth/refresh', { refreshToken }).expect(401);
    const row = await app.get(PrismaService).user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row).toMatchObject({
      status: 'DELETED',
      phone: null,
      email: null,
      passwordHash: null,
      name: null,
    });

    client.token = '';
    await client.redis.del(`login-attempts:${client.e164}`);
    await client.skipResendWait();
    await client.requestOtp().expect(200);
    await client.register(await client.readOtp()).expect(201);
  });

  it('keeps admins out of player and owner features', async () => {
    const admin = await signInAdmin(app);
    const res = await admin.send('delete', '/me').expect(403);
    expect(res.body).toMatchObject({ code: 'ROLE_NOT_ALLOWED' });
  });
});
