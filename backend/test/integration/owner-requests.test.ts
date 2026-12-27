import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, toVietnamTime } from '../../src/common/time/clock.js';
import { PrismaService } from '../../src/database/prisma.service.js';
import { type Client, newVenue, signInAdmin, signUp } from './client.js';
import { createApp } from './create-app.js';

const MISSING = { venueName: 'Sân không tồn tại', address: '1 Lê Lợi, Quận 1' };
const verifyNote = 'Đã gọi số trên Google Maps, đúng chủ sân';

describe('owner requests', () => {
  let app: NestExpressApplication;
  let admin: Client;

  beforeAll(async () => {
    app = await createApp();
    admin = await signInAdmin(app);
  });
  afterAll(async () => {
    await app.close();
  });

  async function submit(client: Client, venue: object): Promise<string> {
    const res = await client.send('post', '/me/owner-request', venue).expect(201);
    return (res.body as { id: string }).id;
  }
  const approve = (id: string) =>
    admin.send('post', `/admin/owner-requests/${id}/approve`, { verifyNote });

  it('TK-06 keeps the request waiting when the venue is not on Google Maps', async () => {
    const client = await signUp(app);
    const id = await submit(client, MISSING);
    const waiting = await client.send('get', '/me/owner-request').expect(200);
    expect(waiting.body).toMatchObject({ id, status: 'PENDING', mapsStatus: 'NOT_FOUND' });

    const res = await approve(id).expect(409);
    expect(res.body).toMatchObject({ code: 'VENUE_NOT_ON_MAPS' });
    const me = await client.send('get', '/me').expect(200);
    expect(me.body).toMatchObject({ role: 'USER' });

    // Submitting again re-checks the same request, then a found venue cannot be sent twice.
    const venue = newVenue();
    expect(await submit(client, venue)).toBe(id);
    const again = await client.send('post', '/me/owner-request', venue).expect(409);
    expect(again.body).toMatchObject({ code: 'OWNER_REQUEST_PENDING' });
  });

  it('AD-01 shows the Google Maps phone, then turns the account into an owner', async () => {
    const client = await signUp(app);
    const venue = newVenue();
    const id = await submit(client, venue);
    const detail = await admin.send('get', `/admin/owner-requests/${id}`).expect(200);
    expect(detail.body).toMatchObject({
      requesterPhone: client.e164,
      place: { name: venue.venueName, phone: expect.any(String) as string },
    });

    await approve(id).expect(204);

    // The access token issued before the change follows the new role at once.
    const me = await client.send('get', '/me').expect(200);
    expect(me.body).toMatchObject({ role: 'OWNER' });
    const created = await client.send('get', '/owner/venue').expect(200);
    expect(created.body).toMatchObject({ name: venue.venueName, isVisible: false });
    await client.send('post', '/me/owner-request', newVenue()).expect(403);
    const mine = await client.send('get', '/me/owner-request').expect(200);
    expect(mine.body).toMatchObject({ status: 'APPROVED', rejectReason: null });

    const prisma = app.get(PrismaService);
    const request = await prisma.ownerRequest.findUniqueOrThrow({ where: { id } });
    expect(request).toMatchObject({ verifyNote, phoneVerifiedAt: expect.any(Date) as Date });
    const logs = await prisma.auditLog.findMany({ where: { entityId: id } });
    expect(logs).toMatchObject([{ action: 'owner_request.approve', reason: verifyNote }]);
  });

  it('AD-01 requires the result of the phone call', async () => {
    const id = await submit(await signUp(app), newVenue());
    await admin.send('post', `/admin/owner-requests/${id}/approve`, {}).expect(400);
  });

  it('AD-01 rejects with a reason the sender can read, then allows a new request', async () => {
    const client = await signUp(app);
    const id = await submit(client, newVenue());
    const reason = 'Người nghe máy không biết yêu cầu này';
    await admin.send('post', `/admin/owner-requests/${id}/reject`, { reason }).expect(204);
    const mine = await client.send('get', '/me/owner-request').expect(200);
    expect(mine.body).toMatchObject({ status: 'REJECTED', rejectReason: reason });
    await approve(id).expect(409);
    expect(await submit(client, newVenue())).not.toBe(id);
  });

  it('gives one venue to one account when two approvals run at the same time', async () => {
    const venue = newVenue();
    const [first, second] = await Promise.all([signUp(app), signUp(app)]);
    const ids = [await submit(first, venue), await submit(second, venue)];
    const results = await Promise.all(ids.map((id) => approve(id)));
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
  });

  it('decides a request once when approve and reject run at the same time', async () => {
    const id = await submit(await signUp(app), newVenue());
    const results = await Promise.all([
      approve(id),
      admin.send('post', `/admin/owner-requests/${id}/reject`, { reason: 'Không liên hệ được' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
  });

  it('lists requests by status, page by page, for admins only', async () => {
    const client = await signUp(app);
    await submit(client, newVenue());
    const url = '/admin/owner-requests?status=PENDING&pageSize=1';
    const res = await admin.send('get', url).expect(200);
    const page = res.body as { items: { status: string }[]; total: number };
    expect(page.items).toMatchObject([{ status: 'PENDING' }]);
    expect(page.total).toBeGreaterThanOrEqual(1);
    await client.send('get', url).expect(403);
    await admin.send('get', '/admin/owner-requests?pageSize=1000').expect(400);
    await admin.send('get', '/admin/owner-requests?page=99999999999999').expect(400);
  });

  it('filters by text, phone, status and day', async () => {
    const sender = await signUp(app);
    const venue = newVenue();
    const id = await submit(sender, venue);
    const find = async (query: object) => {
      const res = await admin
        .send('get', '/admin/owner-requests')
        .query({ pageSize: 100, sortOrder: 'desc', ...query })
        .expect(200);
      return (res.body as { items: { id: string }[] }).items.map((request) => request.id);
    };
    const today = toVietnamTime(new Date()).date;

    expect(await find({ q: venue.venueName.toUpperCase() })).toEqual([id]);
    expect(await find({ q: sender.phone })).toEqual([id]);
    const q = venue.venueName;
    expect(await find({ q, status: 'PENDING,REJECTED', mapsStatus: 'FOUND' })).toEqual([id]);
    expect(await find({ q, status: ['APPROVED', 'REJECTED'] })).toEqual([]);
    expect(await find({ q, mapsStatus: 'NOT_FOUND' })).toEqual([]);
    expect(await find({ q, from: today, to: today })).toEqual([id]);
    expect(await find({ q, from: addDays(today, 1) })).toEqual([]);
    expect(await find({ q, to: addDays(today, -1) })).toEqual([]);
    await admin.send('get', '/admin/owner-requests?status=PENDING,WRONG').expect(400);
  });

  it('sorts requests both ways and rejects unknown sorting', async () => {
    const older = await submit(await signUp(app), newVenue());
    const newer = await submit(await signUp(app), newVenue());
    await approve(older).expect(204);
    interface List {
      items: { id: string; status: string; createdAt: string }[];
    }
    const list = async (query: string) =>
      ((await admin.send('get', `/admin/owner-requests?${query}`).expect(200)).body as List).items;

    const latest = await list('sortBy=createdAt&sortOrder=desc&pageSize=100');
    const times = latest.map(({ createdAt }) => createdAt);
    expect(times).toEqual([...times].sort().reverse());
    const position = (id: string) => latest.findIndex((request) => request.id === id);
    expect(position(newer)).toBeGreaterThanOrEqual(0);
    expect(position(newer)).toBeLessThan(position(older));

    expect((await list('sortBy=status&pageSize=1'))[0]?.status).toBe('PENDING');
    expect((await list('sortBy=status&sortOrder=desc&pageSize=1'))[0]?.status).not.toBe('PENDING');
    await admin.send('get', '/admin/owner-requests?sortBy=passwordHash').expect(400);
    await admin.send('get', '/admin/owner-requests?sortOrder=down').expect(400);
  });
});
