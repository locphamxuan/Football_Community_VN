import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { MapsClient } from '../../src/integrations/maps/maps.client.js';
import { type Client, signInAdmin, signUp, signUpOwner } from './client.js';
import { createApp } from './create-app.js';

const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');
const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const ACCOUNT = '0123456789';
const DEPOSIT = {
  depositPercent: 30,
  cancelBeforeHours: 24,
  bankBin: '970436',
  bankAccountNumber: ACCOUNT,
  bankAccountName: 'NGUYEN VAN A',
};
const HOURS = DAYS.map((weekday) => ({ weekday, openTime: '06:00', closeTime: '22:00' }));
const pricesFor = (pitchType: number, days = DAYS) =>
  days.map((day) => ({
    pitchType,
    day,
    startTime: '06:00',
    endTime: '22:00',
    pricePerHour: 300_000,
  }));

interface Pitch {
  id: string;
  name: string;
  componentIds: string[];
}

describe('venues', () => {
  let app: NestExpressApplication;
  let admin: Client;
  let wardId: string;

  beforeAll(async () => {
    app = await createApp();
    admin = await signInAdmin(app);
    wardId = (await app.get(PrismaService).ward.findFirstOrThrow()).id;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await app.close();
  });

  const newOwner = () => signUpOwner(app, admin);

  async function addPitch(
    owner: Client,
    pitch: { name: string; type: number; componentIds?: string[] },
  ): Promise<Pitch> {
    const res = await owner.send('post', '/owner/pitches', pitch).expect(201);
    const created = (res.body as Pitch[]).find(({ name }) => name === pitch.name);
    if (!created) throw new Error('Pitch was not created');
    return created;
  }

  const setVisible = (owner: Client, isVisible = true) =>
    owner.send('put', '/owner/venue/visibility', { isVisible });

  async function newVisibleOwner(): Promise<Client> {
    const owner = await newOwner();
    await owner
      .send('patch', '/owner/venue', {
        businessName: 'Hộ kinh doanh A',
        contactPhone: '028 3812 3456',
        wardId,
        location: { lat: 10.77, lng: 106.7 },
        allowedDurations: [90, 60],
      })
      .expect(200);
    await owner.send('post', '/owner/venue/images').attach('file', PNG, 'a.png').expect(201);
    await owner.send('put', '/owner/venue/hours', { hours: HOURS }).expect(200);
    await addPitch(owner, { name: 'Sân 1', type: 5 });
    await owner.send('put', '/owner/prices', { rules: pricesFor(5) }).expect(200);
    await owner.send('put', '/owner/deposit-settings', DEPOSIT).expect(200);
    await setVisible(owner).expect(200);
    return owner;
  }

  describe('visibility', () => {
    it('names every missing item and stays hidden', async () => {
      const owner = await newOwner();
      const res = await setVisible(owner).expect(409);
      const missing = [
        'BUSINESS_INFO',
        'LOCATION',
        'IMAGES',
        'DURATIONS',
        'HOURS',
        'PITCHES',
        'PRICES',
        'DEPOSIT_SETTINGS',
      ];
      expect(res.body).toMatchObject({ code: 'VENUE_INCOMPLETE', details: { missing } });
      const venue = await owner.send('get', '/owner/venue').expect(200);
      expect(venue.body).toMatchObject({ isVisible: false, missing });
    });

    it('CS-02 shows a complete venue and hides it again', async () => {
      const owner = await newVisibleOwner();
      const res = await owner.send('get', '/owner/venue').expect(200);
      expect(res.body).toMatchObject({
        isVisible: true,
        missing: [],
        contactPhone: '+842838123456',
        location: { lat: 10.77, lng: 106.7 },
        allowedDurations: [60, 90],
      });
      const hidden = await setVisible(owner, false).expect(200);
      expect(hidden.body).toMatchObject({ isVisible: false });
    });

    it('CS-11 cannot be visible without deposit settings', async () => {
      const owner = await newVisibleOwner();
      await setVisible(owner, false).expect(200);
      await app
        .get(PrismaService)
        .venueDepositSettings.deleteMany({ where: { venue: { owner: { phone: owner.e164 } } } });
      const res = await setVisible(owner).expect(409);
      expect(res.body).toMatchObject({ details: { missing: ['DEPOSIT_SETTINGS'] } });
    });

    it('rolls back changes that would leave a visible venue incomplete', async () => {
      const owner = await newVisibleOwner();
      const newType = await owner
        .send('post', '/owner/pitches', { name: 'Sân 7', type: 7 })
        .expect(409);
      expect(newType.body).toMatchObject({ details: { missing: ['PRICES'] } });
      const pitches = await owner.send('get', '/owner/pitches').expect(200);
      expect(pitches.body).toHaveLength(1);

      await owner.send('put', '/owner/venue/hours', { hours: [] }).expect(409);
      await owner.send('put', '/owner/prices', { rules: [] }).expect(409);
    });
  });

  describe('CS-02 venue', () => {
    it('rejects a pin far from the place verified on Google Maps', async () => {
      const owner = await newOwner();
      vi.spyOn(app.get(MapsClient), 'getPlace').mockResolvedValue({
        placeId: 'x',
        name: '',
        address: '',
        phone: null,
        mapsUrl: null,
        location: { lat: 10.77, lng: 106.7 },
      });
      const pin = (lat: number) =>
        owner.send('patch', '/owner/venue', { location: { lat, lng: 106.7 } });
      await pin(10.774).expect(200); // About 440 m away.
      const res = await pin(10.775).expect(400); // About 560 m away.
      expect(res.body).toMatchObject({ code: 'LOCATION_TOO_FAR', details: { maxMeters: 500 } });
    });

    it('rejects unknown wards, invalid durations and protected fields', async () => {
      const owner = await newOwner();
      const patch = (body: object) => owner.send('patch', '/owner/venue', body).expect(400);
      const ward = await patch({ wardId: '00000000-0000-4000-8000-000000000000' });
      expect(ward.body).toMatchObject({ code: 'WARD_NOT_FOUND' });
      await patch({ allowedDurations: [45] });
      await patch({ name: null });
      await patch({ googlePlaceId: 'other' });
    });

    it('keeps opening hours, including shifts after midnight', async () => {
      const owner = await newOwner();
      const put = (hours: object[]) => owner.send('put', '/owner/venue/hours', { hours });
      const hours = [
        { weekday: 'MONDAY', openTime: '06:00', closeTime: '02:00' },
        { weekday: 'TUESDAY', openTime: '02:00', closeTime: '00:00' },
      ];
      const saved = await put(hours.toReversed()).expect(200);
      expect(saved.body).toMatchObject({ hours });

      const early = { weekday: 'TUESDAY', openTime: '01:30', closeTime: '22:00' };
      const res = await put([{ ...hours[0] }, early]).expect(400);
      expect(res.body).toMatchObject({ code: 'HOURS_OVERLAP', details: { weekday: 'TUESDAY' } });
      await put([{ ...early, openTime: '06:15' }]).expect(400);
      await put([early, early]).expect(400);
    });

    it('limits images to 10, even with parallel uploads', async () => {
      const owner = await newOwner();
      const upload = () => owner.send('post', '/owner/venue/images').attach('file', PNG, 'a.png');
      const results = await Promise.all(Array.from({ length: 12 }, upload));
      expect(results.filter(({ status }) => status === 201)).toHaveLength(10);
      expect(results.filter(({ status }) => status === 409)).toHaveLength(2);

      const venue = await owner.send('get', '/owner/venue').expect(200);
      const [first] = (venue.body as { images: { id: string }[] }).images;
      const path = `/owner/venue/images/${first?.id ?? ''}`;
      const removed = await owner.send('delete', path).expect(200);
      expect((removed.body as { images: object[] }).images).toHaveLength(9);
      await owner.send('delete', path).expect(404);
    });
  });

  describe('CS-03 and CS-04 pitches', () => {
    it('creates, renames, pauses and deletes a pitch', async () => {
      const owner = await newOwner();
      const { id } = await addPitch(owner, { name: 'Sân 1', type: 5 });
      const changes = { name: 'Sân A', status: 'MAINTENANCE' };
      const updated = await owner.send('patch', `/owner/pitches/${id}`, changes).expect(200);
      expect(updated.body).toEqual([{ id, type: 5, componentIds: [], ...changes }]);
      const removed = await owner.send('delete', `/owner/pitches/${id}`).expect(200);
      expect(removed.body).toEqual([]);
    });

    it('rejects duplicate names and unknown types', async () => {
      const owner = await newOwner();
      await addPitch(owner, { name: 'Sân 1', type: 5 });
      const res = await owner
        .send('post', '/owner/pitches', { name: 'Sân 1', type: 7 })
        .expect(409);
      expect(res.body).toMatchObject({ code: 'PITCH_NAME_TAKEN' });
      await owner.send('post', '/owner/pitches', { name: 'Sân 2', type: 6 }).expect(400);
    });

    it('builds a combined pitch and protects its components', async () => {
      const owner = await newOwner();
      const a = await addPitch(owner, { name: 'A', type: 5 });
      const b = await addPitch(owner, { name: 'B', type: 5 });
      const combined = await addPitch(owner, {
        name: 'A+B',
        type: 7,
        componentIds: [a.id, b.id],
      });
      expect(combined.componentIds.toSorted()).toEqual([a.id, b.id].toSorted());

      const res = await owner.send('delete', `/owner/pitches/${a.id}`).expect(409);
      expect(res.body).toMatchObject({ code: 'PITCH_IN_COMBINED' });
      await owner.send('delete', `/owner/pitches/${combined.id}`).expect(200);
      await owner.send('delete', `/owner/pitches/${a.id}`).expect(200);
    });

    it('rejects components that are too few, too large, combined or from another venue', async () => {
      const owner = await newOwner();
      const [a, b, seven] = [
        await addPitch(owner, { name: 'A', type: 5 }),
        await addPitch(owner, { name: 'B', type: 5 }),
        await addPitch(owner, { name: 'C', type: 7 }),
      ];
      const combined = await addPitch(owner, { name: 'AB', type: 7, componentIds: [a.id, b.id] });
      const foreign = await addPitch(await newOwner(), { name: 'X', type: 5 });
      const combine = (type: number, ...componentIds: string[]) =>
        owner.send('post', '/owner/pitches', { name: 'Ghép', type, componentIds });
      await combine(7, a.id).expect(400);
      await combine(7, a.id, seven.id).expect(400);
      await combine(11, combined.id, seven.id).expect(400);
      await combine(7, a.id, foreign.id).expect(404);
    });
  });

  describe('CS-05 prices', () => {
    it('replaces the table, shows gaps and lists holidays', async () => {
      const owner = await newOwner();
      await owner.send('put', '/owner/venue/hours', { hours: HOURS }).expect(200);
      await addPitch(owner, { name: 'Sân 1', type: 5 });
      const holiday = { ...pricesFor(5)[0], day: 'HOLIDAY', pricePerHour: 500_000 };
      const rules = [...pricesFor(5, DAYS.slice(0, 6)), holiday];
      const res = await owner.send('put', '/owner/prices', { rules }).expect(200);
      expect(res.body).toMatchObject({
        rules,
        gaps: [{ pitchType: 5, day: 'SUNDAY', startTime: '06:00', endTime: '22:00' }],
      });
      const prisma = app.get(PrismaService);
      const tet = await prisma.holiday.count({ where: { name: 'Tết Nguyên đán' } });
      expect(tet).toBe(7);
      expect((res.body as { holidays: unknown }).holidays).toBeInstanceOf(Array);
    });

    it('rejects overlaps, windows across midnight and odd amounts', async () => {
      const owner = await newOwner();
      const [rule] = pricesFor(5);
      const put = (...rules: object[]) => owner.send('put', '/owner/prices', { rules }).expect(400);
      const overlap = await put({ ...rule }, { ...rule, startTime: '21:30', endTime: '00:00' });
      expect(overlap.body).toMatchObject({ code: 'PRICES_OVERLAP', details: { day: 'MONDAY' } });
      const night = await put({ ...rule, startTime: '22:00', endTime: '02:00' });
      expect(night.body).toMatchObject({ code: 'PRICE_CROSSES_MIDNIGHT' });
      await put({ ...rule, pricePerHour: 300_500 });
      await put({ ...rule, pricePerHour: 0 });
    });
  });

  describe('CS-11 deposit settings', () => {
    it('encrypts the bank account, shows 4 digits and logs the change', async () => {
      const owner = await newOwner();
      const res = await owner.send('put', '/owner/deposit-settings', DEPOSIT).expect(200);
      expect(res.body).toMatchObject({
        settings: { depositPercent: 30, cancelBeforeHours: 24, bankAccountLast4: '6789' },
        depositPercentLimits: { min: 10, max: 50 },
        cancelBeforeHoursLimits: { min: 2, max: 48 },
      });
      const { id } = (await owner.send('get', '/owner/venue').expect(200)).body as { id: string };
      const prisma = app.get(PrismaService);
      const stored = await prisma.venueDepositSettings.findUniqueOrThrow({
        where: { venueId: id },
      });
      const logs = await prisma.auditLog.findMany({ where: { entityId: id } });
      expect(logs).toHaveLength(1);
      for (const text of [res.text, JSON.stringify(stored), JSON.stringify(logs)]) {
        expect(text).not.toContain(ACCOUNT);
      }
    });

    it('requires every field and enforces the limits', async () => {
      const owner = await newOwner();
      const put = (changes: object) =>
        owner.send('put', '/owner/deposit-settings', { ...DEPOSIT, ...changes }).expect(400);
      await put({ bankAccountNumber: undefined });
      const res = await put({ depositPercent: 0, cancelBeforeHours: 49 });
      expect(res.body).toMatchObject({
        code: 'DEPOSIT_SETTINGS_OUT_OF_RANGE',
        details: [{ field: 'depositPercent' }, { field: 'cancelBeforeHours' }],
      });
    });
  });

  it('is closed to players and admins, and separate for each owner', async () => {
    const player = await signUp(app);
    await player.send('get', '/owner/venue').expect(403);
    await admin.send('patch', '/owner/venue', { name: 'Admin sửa' }).expect(403);

    const [first, second] = [await newOwner(), await newOwner()];
    const { id } = await addPitch(first, { name: 'Sân 1', type: 5 });
    await second.send('patch', `/owner/pitches/${id}`, { name: 'Khác' }).expect(404);
    await second.send('delete', `/owner/pitches/${id}`).expect(404);
  });

  it('TK-05 hides the venue and erases bank details when the owner leaves', async () => {
    const owner = await newVisibleOwner();
    const { id } = (await owner.send('get', '/owner/venue').expect(200)).body as { id: string };
    await owner.send('delete', '/me').expect(204);
    const venue = await app
      .get(PrismaService)
      .venue.findUniqueOrThrow({ where: { id }, include: { depositSettings: true } });
    expect(venue).toMatchObject({ isVisible: false, contactPhone: null, depositSettings: null });
  });
});
