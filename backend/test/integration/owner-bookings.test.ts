import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, toVietnamTime } from '../../src/common/time/clock.js';
import { type Client, signInAdmin, signUp } from './client.js';
import { createApp } from './create-app.js';
import { addPitch, signUpVisibleOwner } from './venue-setup.js';

const day = (offset: number) => addDays(toVietnamTime(new Date()).date, offset);

interface Listed {
  id: string;
  code: string;
  customerName: string;
}

describe('CS-12 owner booking list', () => {
  let app: NestExpressApplication;
  let owner: Client;
  let other: Client;
  let pitches: { first: string; second: string };
  let cancelled: Listed;

  const add = async (pitchId: string, name: string, date: string, hours: [string, string]) => {
    const [start, end] = hours;
    const res = await owner
      .send('post', '/owner/walk-ins', {
        pitchId,
        startAt: `${date}T${start}:00+07:00`,
        endAt: `${date}T${end}:00+07:00`,
        customerName: name,
        customerPhone: name === 'Anh Đức' ? '0912 345 678' : undefined,
      })
      .expect(201);
    return res.body as Listed;
  };
  const list = (query: object = {}, client = owner) =>
    client.send('get', '/owner/bookings').query(query);
  const names = async (query: object = {}, client = owner) =>
    ((await list(query, client).expect(200)).body as { items: Listed[] }).items.map(
      ({ customerName }) => customerName,
    );

  beforeAll(async () => {
    app = await createApp();
    const admin = await signInAdmin(app);
    [owner, other] = await Promise.all([
      signUpVisibleOwner(app, admin),
      signUpVisibleOwner(app, admin),
    ]);
    const first = ((await owner.send('get', '/owner/pitches')).body as { id: string }[])[0]?.id;
    if (!first) throw new Error('The venue has no pitch');
    pitches = { first, second: (await addPitch(owner, { name: 'Sân 2', type: 5 })).id };

    await add(pitches.first, 'Anh Đức', day(2), ['06:00', '07:30']);
    await add(pitches.second, 'Chị Hoa', day(2), ['20:30', '22:00']);
    await add(pitches.first, 'Anh Nam_1', day(4), ['18:00', '19:00']);
    cancelled = await add(pitches.first, 'Anh Tú', day(3), ['18:00', '19:00']);
    await owner
      .send('post', `/owner/bookings/${cancelled.id}/cancel`, { reason: 'Khách bận' })
      .expect(200);
  });
  afterAll(async () => {
    await app.close();
  });

  it('shows every booking by match time, cancelled ones too, page by page', async () => {
    expect(await names()).toEqual(['Anh Đức', 'Chị Hoa', 'Anh Tú', 'Anh Nam_1']);
    const page = await list({ page: 2, pageSize: 3 }).expect(200);
    expect(page.body).toMatchObject({
      items: [{ customerName: 'Anh Nam_1', pitchName: 'Sân 1', cancelReason: null }],
      total: 4,
      page: 2,
      pageSize: 3,
      totalPages: 2,
    });
  });

  it('sorts by booking time and amount', async () => {
    expect(await names({ sortBy: 'createdAt', sortOrder: 'desc' })).toEqual([
      'Anh Tú',
      'Anh Nam_1',
      'Chị Hoa',
      'Anh Đức',
    ]);
    // 90 minutes cost more than 60; equal amounts go by match time.
    expect(await names({ sortBy: 'totalAmount', sortOrder: 'desc' })).toEqual([
      'Anh Đức',
      'Chị Hoa',
      'Anh Tú',
      'Anh Nam_1',
    ]);
    await list({ sortBy: 'customerPhone' }).expect(400);
  });

  it('filters by status, source, pitch and day', async () => {
    const res = await list({ status: 'CANCELLED' }).expect(200);
    expect(res.body).toMatchObject({
      items: [{ id: cancelled.id, status: 'CANCELLED', cancelReason: 'Khách bận' }],
      total: 1,
    });
    expect(await names({ status: 'BOOKED,CANCELLED' })).toHaveLength(4);
    expect(await names({ status: ['BOOKED', 'EXPIRED'] })).toHaveLength(3);
    expect(await names({ source: 'WEB' })).toEqual([]);
    expect(await names({ pitchId: pitches.second })).toEqual(['Chị Hoa']);
    // Early and late matches both belong to the Vietnamese day.
    expect(await names({ from: day(2), to: day(2) })).toEqual(['Anh Đức', 'Chị Hoa']);
    expect(await names({ from: '1900-01-01', to: '9999-12-31' })).toHaveLength(4);
    expect(await names({ from: day(3) })).toEqual(['Anh Tú', 'Anh Nam_1']);
    expect(await names({ from: day(3), status: 'BOOKED', q: 'anh' })).toEqual(['Anh Nam_1']);
  });

  it('finds by code, name and phone, and takes % and _ literally', async () => {
    expect(await names({ q: cancelled.code.toLowerCase() })).toEqual(['Anh Tú']);
    expect(await names({ q: 'anh đức' })).toEqual(['Anh Đức']);
    expect(await names({ q: '0912345' })).toEqual(['Anh Đức']);
    expect(await names({ q: '+84 912 345 678' })).toEqual(['Anh Đức']);
    expect(await names({ q: '_' })).toEqual(['Anh Nam_1']);
    expect(await names({ q: '%' })).toEqual([]);
  });

  it('rejects wrong filters', async () => {
    await list({ status: 'LOST' }).expect(400);
    await list({ from: '2027-02-30' }).expect(400);
    await list({ pitchId: 'x' }).expect(400);
    await list({ venueId: pitches.first }).expect(400);
    const res = await list({ from: day(3), to: day(2) }).expect(400);
    expect(res.body).toMatchObject({ code: 'INVALID_TIME' });
  });

  it('never shows the bookings of another owner, and is closed to players', async () => {
    expect(await names({}, other)).toEqual([]);
    expect(await names({ pitchId: pitches.first }, other)).toEqual([]);
    await list({}, await signUp(app)).expect(403);
  });
});
