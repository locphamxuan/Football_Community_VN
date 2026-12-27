import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaService } from '../../src/database/prisma.service.js';
import { type Client, signUpOwner } from './client.js';

export const PNG = Buffer.from('89504e470d0a1a0a0000', 'hex');
export const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
export const ACCOUNT = '0123456789';
export const DEPOSIT = {
  depositPercent: 30,
  cancelBeforeHours: 24,
  bankBin: '970436',
  bankAccountNumber: ACCOUNT,
  bankAccountName: 'NGUYEN VAN A',
};
export const HOURS = DAYS.map((weekday) => ({ weekday, openTime: '06:00', closeTime: '22:00' }));
export const pricesFor = (pitchType: number, days = DAYS) =>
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

export async function addPitch(
  owner: Client,
  pitch: { name: string; type: number; componentIds?: string[] },
): Promise<Pitch> {
  const res = await owner.send('post', '/owner/pitches', pitch).expect(201);
  const created = (res.body as Pitch[]).find(({ name }) => name === pitch.name);
  if (!created) throw new Error('Pitch was not created');
  return created;
}

export const setVisible = (owner: Client, isVisible = true) =>
  owner.send('put', '/owner/venue/visibility', { isVisible });

/** An owner whose venue is complete and visible, open every day, with one 5-a-side pitch. */
export async function signUpVisibleOwner(
  app: NestExpressApplication,
  admin: Client,
  location = { lat: 10.77, lng: 106.7 },
): Promise<Client> {
  const owner = await signUpOwner(app, admin);
  const { id: wardId } = await app.get(PrismaService).ward.findFirstOrThrow();
  await owner
    .send('patch', '/owner/venue', {
      businessName: 'Hộ kinh doanh A',
      contactPhone: '028 3812 3456',
      wardId,
      location,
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
