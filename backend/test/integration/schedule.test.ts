import { randomInt } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, toVietnamTime } from '../../src/common/time/clock.js';
import { PrismaService } from '../../src/database/prisma.service.js';
import { Client, signInAdmin, signUp } from './client.js';
import { createApp } from './create-app.js';
import { addPitch, DAYS, HOURS, pricesFor, signUpVisibleOwner } from './venue-setup.js';

const day = (offset: number) => addDays(toVietnamTime(new Date()).date, offset);
const DATE = day(3);
const at = (time: string, date = DATE) => `${date}T${time}:00+07:00`;
const ERROR = (code: string) => ({ code }) as object;

interface Slot {
  startAt: string;
  isAvailable: boolean;
  totalAmount: number;
}

describe('schedule', () => {
  let app: NestExpressApplication;
  let admin: Client;

  beforeAll(async () => {
    app = await createApp();
    admin = await signInAdmin(app);
  });
  afterAll(async () => {
    await app.close();
  });

  const venueId = async (owner: Client) =>
    ((await owner.send('get', '/owner/venue').expect(200)).body as { id: string }).id;
  const pitchId = async (owner: Client) => {
    const res = await owner.send('get', '/owner/pitches').expect(200);
    return (res.body as { id: string }[])[0]?.id ?? '';
  };
  const walkIn = (owner: Client, pitch: string, start = '18:00', end = '19:00', date = DATE) =>
    owner.send('post', '/owner/walk-ins', {
      pitchId: pitch,
      startAt: at(start, date),
      endAt: at(end, date),
      customerName: 'Anh Ba',
      customerPhone: '0901234567',
    });
  const block = (owner: Client, pitch: string, start: string, end: string) =>
    owner.send('post', '/owner/blocks', {
      pitchId: pitch,
      startAt: at(start),
      endAt: at(end),
      reason: 'Thay cỏ',
    });

  async function slots(owner: Client, pitchType = 5, date = DATE, duration = 60) {
    const res = await new Client(app)
      .send('get', `/venues/${await venueId(owner)}/availability`)
      .query({ date, pitchType, duration })
      .expect(200);
    return res.body as Slot[];
  }
  async function isFree(owner: Client, time: string, pitchType = 5): Promise<boolean | undefined> {
    const start = new Date(at(time)).toISOString();
    return (await slots(owner, pitchType)).find(({ startAt }) => startAt === start)?.isAvailable;
  }

  /** Two 5-a-side pitches that can be joined into one 7-a-side pitch. */
  async function newCombinedVenue() {
    const owner = await signUpVisibleOwner(app, admin);
    const rules = [...pricesFor(5), ...pricesFor(7)];
    await owner.send('put', '/owner/prices', { rules }).expect(200);
    const first = await pitchId(owner);
    const second = (await addPitch(owner, { name: 'Sân 2', type: 5 })).id;
    const componentIds = [first, second];
    const combined = (await addPitch(owner, { name: 'Sân ghép', type: 7, componentIds })).id;
    return { owner, first, second, combined };
  }

  describe('QT-01 no double booking', () => {
    it('gives the last pitch to exactly one of 100 parallel requests', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      const results = await Promise.all(Array.from({ length: 100 }, () => walkIn(owner, pitch)));
      expect(results.filter(({ status }) => status === 201)).toHaveLength(1);
      expect(results.filter(({ status }) => status === 409)).toHaveLength(99);
      expect(await app.get(PrismaService).booking.count({ where: { pitchId: pitch } })).toBe(1);
    });

    it('is enforced by Postgres itself', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      const booking = (await walkIn(owner, pitch).expect(201)).body as { id: string };
      const insert = app.get(PrismaService).$executeRaw`
        INSERT INTO occupancies (unit_pitch_id, pitch_id, during, booking_id)
        VALUES (${pitch}::uuid, ${pitch}::uuid,
          tstzrange(${new Date(at('18:30'))}, ${new Date(at('19:30'))}), ${booking.id}::uuid)`;
      await expect(insert).rejects.toThrow('occupancies_no_overlap');
    });

    it('lets matches touch but not overlap', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      await walkIn(owner, pitch, '18:00', '19:00').expect(201);
      await walkIn(owner, pitch, '19:00', '20:00').expect(201);
      const res = await walkIn(owner, pitch, '17:30', '18:30').expect(409);
      expect(res.body).toMatchObject(ERROR('SLOT_UNAVAILABLE'));
    });

    it('CS-04 locks components with the combined pitch and the other way round', async () => {
      const { owner, first, second, combined } = await newCombinedVenue();
      await walkIn(owner, combined, '18:00', '19:00').expect(201);
      expect(await isFree(owner, '18:00', 5)).toBe(false);
      await walkIn(owner, first, '18:00', '19:00').expect(409);
      await walkIn(owner, second, '18:30', '19:30').expect(409);

      await walkIn(owner, second, '20:00', '21:00').expect(201);
      expect(await isFree(owner, '20:00', 5)).toBe(true);
      expect(await isFree(owner, '20:00', 7)).toBe(false);
      await walkIn(owner, combined, '20:00', '21:00').expect(409);
    });

    it('never books a combined pitch and its components together under load', async () => {
      const { owner, first, second, combined } = await newCombinedVenue();
      const results = await Promise.all(
        Array.from({ length: 30 }, (_, i) => walkIn(owner, [combined, first, second][i % 3] ?? '')),
      );
      expect(results.every(({ status }) => status === 201 || status === 409)).toBe(true);
      const won = results.filter(({ status }) => status === 201);
      const booked = won.map(({ body }) => (body as { pitchId: string }).pitchId);
      if (booked.includes(combined)) expect(booked).toEqual([combined]);
      else expect(booked.toSorted()).toEqual([first, second].toSorted());
    });
  });

  describe('CS-08 walk-ins', () => {
    it('books at once with only a name, copies the price and shows guests a full slot', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const res = await owner
        .send('post', '/owner/walk-ins', {
          pitchId: await pitchId(owner),
          startAt: at('18:00'),
          endAt: at('19:30'),
          customerName: 'Anh Ba',
        })
        .expect(201);
      expect(res.body).toMatchObject({
        source: 'WALK_IN',
        status: 'BOOKED',
        totalAmount: 450_000,
        customerPhone: null,
        code: expect.stringMatching(/^[2-9A-Z]{8}$/) as string,
      });
      expect(await isFree(owner, '18:00')).toBe(false);
      expect(await isFree(owner, '19:30')).toBe(true);

      // QT-07: a new price does not change it.
      const rules = pricesFor(5).map((rule) => ({ ...rule, pricePerHour: 900_000 }));
      await owner.send('put', '/owner/prices', { rules }).expect(200);
      const calendar = await owner.send('get', `/owner/calendar?from=${DATE}`).expect(200);
      expect(calendar.body).toMatchObject({ bookings: [{ totalAmount: 450_000 }] });
    });

    it('rejects times outside the rules', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      const invalid = [
        await walkIn(owner, pitch, '05:30', '06:30'), // Closed.
        await walkIn(owner, pitch, '21:30', '22:30'), // Closes at 22:00.
        await walkIn(owner, pitch, '18:00', '20:00'), // 120 minutes is not offered.
        await walkIn(owner, pitch, '19:00', '18:00'),
        await walkIn(owner, pitch, '18:15', '19:15'), // Not on a 30-minute step.
        await walkIn(owner, pitch, '18:00', '19:00', day(-1)),
        await walkIn(owner, pitch, '18:00', '19:00', day(32)),
      ];
      expect(invalid.map(({ status }) => status)).toEqual(invalid.map(() => 400));
    });

    it('DS-06 cancels with a reason, frees the slot and writes the log', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      const { id } = (await walkIn(owner, pitch).expect(201)).body as { id: string };
      const cancel = (body: object) => owner.send('post', `/owner/bookings/${id}/cancel`, body);
      await cancel({}).expect(400);
      const reason = 'Khách báo bận';
      const res = await cancel({ reason }).expect(200);
      expect(res.body).toMatchObject({ status: 'CANCELLED' });
      await cancel({ reason }).expect(409);
      await walkIn(owner, pitch).expect(201);

      const logs = await app.get(PrismaService).auditLog.findMany({
        where: { entityId: id },
        orderBy: { createdAt: 'asc' },
      });
      expect(logs).toMatchObject([
        { action: 'booking.create' },
        { action: 'booking.cancel', reason },
      ]);
    });
  });

  describe('CS-07 blocks', () => {
    it('blocks free time only, and frees it again', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const pitch = await pitchId(owner);
      await walkIn(owner, pitch, '18:00', '19:00').expect(201);
      const taken = await block(owner, pitch, '08:00', '18:30').expect(409);
      expect(taken.body).toMatchObject(ERROR('SLOT_UNAVAILABLE'));

      const { id } = (await block(owner, pitch, '08:00', '18:00').expect(201)).body as {
        id: string;
      };
      expect(await isFree(owner, '17:00')).toBe(false);
      await walkIn(owner, pitch, '10:00', '11:00').expect(409);
      await owner.send('delete', `/owner/blocks/${id}`).expect(204);
      expect(await isFree(owner, '17:00')).toBe(true);
      await owner.send('delete', `/owner/blocks/${id}`).expect(404);
    });

    it('rejects a day that does not exist', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const res = await owner
        .send('post', '/owner/blocks', {
          pitchId: await pitchId(owner),
          startAt: at('18:00', '2027-02-30'),
          endAt: at('19:00', '2027-02-30'),
          reason: 'Thay cỏ',
        })
        .expect(400);
      expect(res.body).toMatchObject({ details: [{ field: 'startAt' }, { field: 'endAt' }] });
    });
  });

  describe('CS-06 calendar', () => {
    it('shows bookings, blocks and every pitch they make busy', async () => {
      const { owner, first, second, combined } = await newCombinedVenue();
      await walkIn(owner, combined, '18:00', '19:00').expect(201);
      await block(owner, first, '08:00', '10:00').expect(201);
      const cancelled = await walkIn(owner, second, '20:00', '21:00').expect(201);
      const { id } = cancelled.body as { id: string };
      const cancelPath = `/owner/bookings/${id}/cancel`;
      await owner.send('post', cancelPath, { reason: 'Nhập nhầm' }).expect(200);

      const res = await owner.send('get', `/owner/calendar?from=${DATE}&days=1`).expect(200);
      const body = res.body as Record<'bookings' | 'blocks', { busyPitchIds: string[] }[]>;
      expect(res.body).toMatchObject({
        bookings: [{ customerName: 'Anh Ba', customerPhone: '+84901234567', pitchId: combined }],
        blocks: [{ reason: 'Thay cỏ', pitchId: first }],
        openRanges: [{ startAt: new Date(at('06:00')).toISOString() }],
      });
      expect(body.bookings[0]?.busyPitchIds.toSorted()).toEqual(
        [first, second, combined].toSorted(),
      );
      expect(body.blocks[0]?.busyPitchIds.toSorted()).toEqual([first, combined].toSorted());

      const week = await owner.send('get', `/owner/calendar?from=${day(0)}&days=7`).expect(200);
      expect((week.body as { bookings: object[] }).bookings).toHaveLength(1);
      const nextDay = await owner.send('get', `/owner/calendar?from=${day(4)}`).expect(200);
      expect(nextDay.body).toMatchObject({ bookings: [], blocks: [] });
      await owner.send('get', '/owner/calendar?from=2027-02-30').expect(400);
    });
  });

  describe('QT-08 changes that affect bookings', () => {
    it('refuses to pause or delete a booked pitch, or close during a match', async () => {
      const { owner, first, second, combined } = await newCombinedVenue();
      const { id } = (await walkIn(owner, combined).expect(201)).body as { id: string };
      const pause = (pitch: string) =>
        owner.send('patch', `/owner/pitches/${pitch}`, { status: 'MAINTENANCE' });
      const res = await pause(first).expect(409);
      expect(res.body).toMatchObject({ code: 'BOOKINGS_AFFECTED', details: [{}] });
      const pausedCombined = await pause(combined).expect(409);
      expect((pausedCombined.body as { details: object[] }).details).toHaveLength(1);
      const removed = await owner.send('delete', `/owner/pitches/${combined}`).expect(409);
      expect(removed.body).toMatchObject(ERROR('PITCH_HAS_BOOKINGS'));

      const hours = (closeTime: string) => ({ hours: HOURS.map((h) => ({ ...h, closeTime })) });
      await owner.send('put', '/owner/venue/hours', hours('18:30')).expect(409);
      await owner.send('put', '/owner/venue/hours', hours('19:00')).expect(200);
      await owner.send('delete', '/me').expect(409);

      const cancelPath = `/owner/bookings/${id}/cancel`;
      await owner.send('post', cancelPath, { reason: 'Sân hỏng đèn' }).expect(200);
      await walkIn(owner, second, '10:00', '11:00').expect(201);
      await pause(combined).expect(200); // Only its component is booked.
      await pause(first).expect(200);
      const inactive = await walkIn(owner, first, '10:00', '11:00').expect(409);
      expect(inactive.body).toMatchObject(ERROR('PITCH_INACTIVE'));
    });
  });

  describe('SB-05 availability', () => {
    it('lists opening times with prices and nothing about who booked', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      await walkIn(owner, await pitchId(owner)).expect(201);
      const list = await slots(owner, 5, DATE, 90);
      expect(list).toHaveLength(30); // 06:00 to 20:30.
      expect(list[0]).toEqual({
        startAt: new Date(at('06:00')).toISOString(),
        endAt: new Date(at('07:30')).toISOString(),
        isAvailable: true,
        totalAmount: 450_000,
      });
      expect(JSON.stringify(list)).not.toContain('Anh Ba');
      expect((await slots(owner, 7)).every(({ isAvailable }) => !isAvailable)).toBe(true);
    });

    it('QT-05 hides times that are too soon or too far', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const soonest = Date.now() + 2 * 60 * 60 * 1000;
      const today = await slots(owner, 5, day(0));
      expect(today.every(({ startAt }) => Date.parse(startAt) >= soonest - 1000)).toBe(true);
      expect(await slots(owner, 5, day(32))).toEqual([]);
      expect(await slots(owner, 5, DATE, 120)).toEqual([]);
    });
  });

  describe('SB-01 to SB-04 search', () => {
    /** A spot no other test uses, so distance puts this venue first. */
    const newSpot = () => ({ lat: Math.random() * 80, lng: Math.random() * 90 });
    const search = (query: object) =>
      request(app.getHttpServer()).get('/api/v1/venues').query(query);
    interface Found {
      items: { id: string; isAvailable: boolean | null }[];
    }

    it('sorts by distance and shows a summary', async () => {
      const spot = newSpot();
      const near = await signUpVisibleOwner(app, admin, spot);
      const far = await signUpVisibleOwner(app, admin, { ...spot, lat: spot.lat + 0.01 });
      const res = await search({ ...spot, pageSize: 2 }).expect(200);
      expect(res.body).toMatchObject({
        items: [
          {
            id: await venueId(near),
            location: spot,
            pitchTypes: [5],
            minPrice: 300_000,
            maxPrice: 300_000,
            distanceMeters: 0,
            isAvailable: null,
            coverUrl: expect.stringContaining('/uploads/venues/') as string,
          },
          { id: await venueId(far), distanceMeters: 1112 },
        ],
      });
    });

    it('sorts by price, name and distance, and pages through the result', async () => {
      // No other venue has prices in this range, so the whole result is known.
      const base = randomInt(1_000, 90_000) * 1_000;
      const onlyThese = { minPrice: base, maxPrice: base + 2_000 };
      const add = async (name: string, pricePerHour: number, lat: number) => {
        const owner = await signUpVisibleOwner(app, admin, { lat, lng: 100 });
        await owner.send('patch', '/owner/venue', { name }).expect(200);
        // The venue has no 11-a-side pitch, so that price must not count.
        const unused = pricesFor(11).map((rule) => ({ ...rule, pricePerHour: 1_000 }));
        const rules = pricesFor(5).map((rule) => ({ ...rule, pricePerHour }));
        rules.push(...(name === 'Sân Đ' ? unused : []));
        await owner.send('put', '/owner/prices', { rules }).expect(200);
      };
      await add('Sân Ê', base + 1_000, 10);
      await add('Sân Đ', base + 2_000, 12);
      await add('Sân Z', base, 11);
      const names = async (query: object) => {
        const res = await search({ ...onlyThese, ...query }).expect(200);
        return (res.body as { items: { name: string }[] }).items.map(({ name }) => name);
      };

      expect(await names({})).toEqual(['Sân Đ', 'Sân Ê', 'Sân Z']);
      expect(await names({ sortBy: 'name', sortOrder: 'desc' })).toEqual([
        'Sân Z',
        'Sân Ê',
        'Sân Đ',
      ]);
      expect(await names({ sortBy: 'price' })).toEqual(['Sân Z', 'Sân Ê', 'Sân Đ']);
      const location = { lat: 10, lng: 100 };
      expect(await names(location)).toEqual(['Sân Ê', 'Sân Z', 'Sân Đ']);
      expect(await names({ ...location, sortOrder: 'desc' })).toEqual(['Sân Đ', 'Sân Z', 'Sân Ê']);
      expect(await names({ ...location, sortBy: 'price', sortOrder: 'desc' })).toEqual([
        'Sân Đ',
        'Sân Ê',
        'Sân Z',
      ]);

      expect(await names({ q: 'sân đ' })).toEqual(['Sân Đ']);
      expect(await names({ q: '%' })).toEqual([]);

      const paged = { ...onlyThese, pageSize: 2 };
      const last = await search({ ...paged, page: 2 }).expect(200);
      expect(last.body).toMatchObject({
        items: [{ name: 'Sân Z' }],
        total: 3,
        page: 2,
        pageSize: 2,
        totalPages: 2,
      });
      const past = await search({ ...paged, page: 9 }).expect(200);
      expect(past.body).toMatchObject({ items: [], total: 3, totalPages: 2 });

      const noLocation = await search({ sortBy: 'distance' }).expect(400);
      expect(noLocation.body).toMatchObject({ code: 'LOCATION_REQUIRED' });
      await search({ sortBy: 'id; DROP TABLE venues' }).expect(400);
    });

    it('filters by area, pitch type and price without a location', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const id = await venueId(owner);
      const venue = await app
        .get(PrismaService)
        .venue.findUniqueOrThrow({ where: { id }, include: { ward: { include: { area: true } } } });
      const wardId = venue.wardId ?? '';
      const finds = async (query: object) => {
        for (let page = 1; ; page++) {
          const res = await search({ ...query, page, pageSize: 100 }).expect(200);
          const { items } = res.body as Found;
          if (items.some((item) => item.id === id)) return true;
          if (items.length < 100) return false;
        }
      };
      expect(await finds({ wardId })).toBe(true);
      expect(await finds({ areaId: venue.ward?.areaId })).toBe(true);
      expect(await finds({ provinceId: venue.ward?.area.provinceId })).toBe(true);
      expect(await finds({ areaId: '00000000-0000-4000-8000-000000000000' })).toBe(false);
      expect(await finds({ wardId, pitchType: 5, minPrice: 300_000, maxPrice: 300_000 })).toBe(
        true,
      );
      expect(await finds({ wardId, pitchType: 11 })).toBe(false);
      expect(await finds({ wardId, minPrice: 301_000 })).toBe(false);
      expect(await finds({ wardId, maxPrice: 299_000 })).toBe(false);

      await owner.send('put', '/owner/venue/visibility', { isVisible: false }).expect(200);
      expect(await finds({ wardId })).toBe(false);
      await search({}).expect(200);
      await request(app.getHttpServer()).get(`/api/v1/venues/${id}`).expect(404);
    });

    describe('price filter with a time', () => {
      const rule = (pitchType: number, days: string[], from: string, to: string, price: number) =>
        days.map((name) => ({
          pitchType,
          day: name,
          startTime: from,
          endTime: to,
          pricePerHour: price,
        }));
      const cheapUntilFive = [
        ...rule(5, DAYS, '06:00', '17:00', 200_000),
        ...rule(5, DAYS, '17:00', '22:00', 600_000),
      ];
      async function newPricedVenue(rules: object[]) {
        const spot = newSpot();
        const owner = await signUpVisibleOwner(app, admin, spot);
        await owner.send('put', '/owner/prices', { rules }).expect(200);
        const id = await venueId(owner);
        const finds = async (query: object) => {
          const res = await search({ ...spot, pageSize: 1, duration: 60, ...query }).expect(200);
          return (res.body as Found).items[0]?.id === id;
        };
        return { owner, finds };
      }

      it('uses the price of that match, not of another hour', async () => {
        const { finds } = await newPricedVenue(cheapUntilFive);
        expect(await finds({ startAt: at('18:00'), maxPrice: 300_000 })).toBe(false);
        expect(await finds({ startAt: at('18:00'), minPrice: 600_000 })).toBe(true);
        expect(await finds({ startAt: at('10:00'), maxPrice: 300_000 })).toBe(true);
        // Half an hour at each price.
        const exact = { minPrice: 400_000, maxPrice: 400_000 };
        expect(await finds({ startAt: at('16:30'), ...exact })).toBe(true);
      });

      it('uses the holiday price on a holiday', async () => {
        const holiday = day(6);
        const { finds } = await newPricedVenue([
          ...cheapUntilFive,
          ...rule(5, ['HOLIDAY'], '06:00', '12:00', 900_000),
        ]);
        const { holiday: holidays } = app.get(PrismaService);
        const date = new Date(holiday);
        const isNew = (await holidays.count({ where: { date } })) === 0;
        if (isNew) await holidays.create({ data: { date, name: 'Ngày lễ thử' } });
        try {
          expect(await finds({ startAt: at('10:00', holiday), minPrice: 900_000 })).toBe(true);
          expect(await finds({ startAt: at('10:00', holiday), maxPrice: 300_000 })).toBe(false);
          // No holiday price for this hour, so the weekday price applies.
          expect(await finds({ startAt: at('14:00', holiday), maxPrice: 200_000 })).toBe(true);
        } finally {
          if (isNew) await holidays.delete({ where: { date } });
        }
      });

      it('needs one pitch that is both free and in the price range', async () => {
        const { owner, finds } = await newPricedVenue([
          ...rule(5, DAYS, '06:00', '22:00', 200_000),
          ...rule(7, DAYS, '06:00', '22:00', 800_000),
        ]);
        await addPitch(owner, { name: 'Sân 7', type: 7 });
        const small = (await owner.send('get', '/owner/pitches').expect(200)).body as {
          id: string;
          type: number;
        }[];
        await walkIn(owner, small.find(({ type }) => type === 5)?.id ?? '').expect(201);
        const query = { startAt: at('18:00'), availableOnly: true };
        expect(await finds(query)).toBe(true);
        expect(await finds({ ...query, maxPrice: 300_000 })).toBe(false);
      });
    });

    it('ignores prices of pitch types the venue does not have', async () => {
      const spot = newSpot();
      const owner = await signUpVisibleOwner(app, admin, spot);
      const unused = pricesFor(11).map((rule) => ({ ...rule, pricePerHour: 2_000_000 }));
      await owner.send('put', '/owner/prices', { rules: [...pricesFor(5), ...unused] }).expect(200);
      const id = await venueId(owner);
      const res = await search({ ...spot, pageSize: 1 }).expect(200);
      expect(res.body).toMatchObject({ items: [{ id, minPrice: 300_000, maxPrice: 300_000 }] });
      const expensive = await search({ ...spot, pageSize: 1, minPrice: 2_000_000 }).expect(200);
      expect((expensive.body as Found).items[0]?.id).not.toBe(id);
      const detail = await request(app.getHttpServer()).get(`/api/v1/venues/${id}`).expect(200);
      const { prices } = detail.body as { prices: { pitchType: number }[] };
      expect(new Set(prices.map(({ pitchType }) => pitchType))).toEqual(new Set([5]));
    });

    it('keeps the total on a page after the last one', async () => {
      await signUpVisibleOwner(app, admin);
      const res = await search({ page: 100_000 }).expect(200);
      expect(res.body).toMatchObject({ items: [] });
      expect((res.body as { total: number }).total).toBeGreaterThan(0);
    });

    it('agrees with the availability page about free venues', async () => {
      const spot = newSpot();
      const owner = await signUpVisibleOwner(app, admin, spot);
      const id = await venueId(owner);
      await walkIn(owner, await pitchId(owner)).expect(201);
      const check = async (time: string, duration = 60) => {
        const query = { ...spot, startAt: at(time), duration, pageSize: 1 };
        const all = (await search(query).expect(200)).body as Found;
        expect(all.items[0]?.id).toBe(id);
        const free = (await search({ ...query, availableOnly: true }).expect(200)).body as Found;
        expect(free.items[0]?.id === id).toBe(all.items[0]?.isAvailable);
        return all.items[0]?.isAvailable;
      };
      expect(await check('17:00')).toBe(true);
      expect(await check('17:30')).toBe(false);
      expect(await check('19:00')).toBe(true);
      expect(await check('21:30')).toBe(false);
      expect(await check('10:00', 120)).toBe(false);
    });

    it('rejects half-given filters and times that cannot be booked', async () => {
      await search({ lat: 10 }).expect(400);
      await search({ startAt: at('18:00') }).expect(400);
      await search({ availableOnly: true }).expect(400);
      await search({ minPrice: 3_000_000_000 }).expect(400);
      await search({ page: '10000000000000000000' }).expect(400);
      await search({ startAt: at('18:00', day(-1)), duration: 60 }).expect(400);
    });

    it('SB-04 shows guests the venue without private data', async () => {
      const owner = await signUpVisibleOwner(app, admin);
      const id = await venueId(owner);
      const res = await request(app.getHttpServer()).get(`/api/v1/venues/${id}`).expect(200);
      expect(res.body).toMatchObject({
        pitches: [{ type: 5, count: 1 }],
        depositPercent: 30,
        cancelBeforeHours: 24,
        hours: HOURS,
      });
      expect(res.text).not.toMatch(/bank|owner|googlePlace/i);
    });
  });

  it('keeps owners out of each other’s schedule', async () => {
    const [owner, other] = [
      await signUpVisibleOwner(app, admin),
      await signUpVisibleOwner(app, admin),
    ];
    const pitch = await pitchId(owner);
    const { id } = (await walkIn(owner, pitch).expect(201)).body as { id: string };
    await walkIn(other, pitch, '08:00', '09:00').expect(404);
    await block(other, pitch, '08:00', '09:00').expect(404);
    await other.send('post', `/owner/bookings/${id}/cancel`, { reason: 'Phá' }).expect(404);
    const calendar = await other.send('get', `/owner/calendar?from=${DATE}`).expect(200);
    expect(calendar.body).toMatchObject({ bookings: [] });
    await (await signUp(app)).send('get', `/owner/calendar?from=${DATE}`).expect(403);
  });
});
