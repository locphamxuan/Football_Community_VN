import type { INestApplicationContext } from '@nestjs/common';
import { addDays, startOfDay, toVietnamTime, WEEKDAYS } from './common/time/clock.js';
import { PrismaService } from './database/prisma.service.js';
import type { User } from './generated/prisma/client.js';
import { Role } from './generated/prisma/enums.js';
import { BookingsService } from './modules/bookings/bookings.service.js';
import { OwnerRequestsService } from './modules/users/owner-requests.service.js';
import { hashPassword } from './modules/users/password.js';
import { DepositSettingsService } from './modules/venues/deposit-settings.service.js';
import { PitchesService } from './modules/venues/pitches.service.js';
import { PricesService } from './modules/venues/prices.service.js';
import { VenuesService } from './modules/venues/venues.service.js';

export const SAMPLE_PASSWORD = '123456';
const VENUE = { venueName: 'Sân bóng Mẫu Gò Vấp', address: '12 Quang Trung, Gò Vấp' };
/** A 320x180 drawing of a pitch. */
const VENUE_IMAGE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAUAAAAC0CAMAAADSOgUjAAAABlBMVEUufTL////DH+/PAAAB3UlEQVR42u3cwa6DIBAF0Pr/P/22LxUEi3auzbkrC5vJycRFZXi9RERERERE5MHZZDYAAYYCJr5WEt90AAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIECAAAECBAgQIMDv1DmcjwQ4hZeFmA94ek4X4CRfBmE24LvU/4cQwmjAHdLbc4JgMuBeaPerXjAXsMXT+F1NGAvYtGktFAumArZh2kullYYCdlg6a5WlJgNO1gRw3qS7WldrJGBXpL9cVmwiYN/jYL2qWoC/B/jJhWh1gqGAr7M1AZxqpmPADeCol463AA5baQC4ARx00mAPIECA1YDHDKPNDSBAgAABAgQIsBDwpl0dqAMBAgQIECBAgMmA/g8ECPD5gL7K3dWCvgsvtqCTCYst6GzMYgs6nbUo6HwgwFpBZ6QXBZ3SXxQ0J3IK0KTS5YJm5c4Kmta8VtC88CKhifWPBN2ZsCzo1o4LCN0bcz1hSnnZgO7OugMxq7AnAMbWBBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAAQIECBAgQIAAswFlLgABAvxBQBERERERke/kDzaCEPgCtYF3AAAAAElFTkSuQmCC',
  'base64',
);

/**
 * Three accounts and one complete venue with a few bookings, for building the frontend.
 * The venue goes through the same services as a real one. Running it again changes nothing.
 */
export async function loadSampleData(app: INestApplicationContext): Promise<void> {
  const prisma = app.get(PrismaService);
  const passwordHash = await hashPassword(SAMPLE_PASSWORD);
  const consentedAt = new Date();
  const account = (email: string, phone: string, name: string, role: Role = Role.USER) =>
    prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        phone,
        name,
        role,
        passwordHash,
        termsAcceptedAt: consentedAt,
        dataConsentAt: consentedAt,
      },
    });

  const admin = await account('admin@gmail.com', '+84900000001', 'Admin Mẫu', Role.ADMIN);
  const owner = await account('owner@gmail.com', '+84900000002', 'Chủ Sân Mẫu');
  await account('user@gmail.com', '+84900000003', 'Người Dùng Mẫu');
  // Everything below exists already when the account is an owner.
  if (owner.role === Role.USER) await openVenue(app, admin, owner);
}

async function openVenue(app: INestApplicationContext, admin: User, owner: User): Promise<void> {
  const ownerRequests = app.get(OwnerRequestsService);
  const venues = app.get(VenuesService);
  const pitches = app.get(PitchesService);

  const request = await ownerRequests.submit(owner.id, VENUE);
  await ownerRequests.approve(admin.id, request.id, 'Dữ liệu mẫu');

  const ward = await app
    .get(PrismaService)
    .ward.findFirstOrThrow({ where: { name: 'Phường Gò Vấp' } });
  await venues.update(owner.id, {
    businessName: 'Hộ kinh doanh Sân bóng Mẫu',
    contactPhone: '+84900000002',
    wardId: ward.id,
    location: { lat: 10.8387, lng: 106.6653 },
    amenities: ['Gửi xe miễn phí', 'Wifi', 'Phòng thay đồ', 'Căn tin'],
    allowedDurations: [60, 90, 120],
  });
  await venues.addImage(owner.id, { content: VENUE_IMAGE, extension: 'png' });
  await venues.replaceHours(
    owner.id,
    WEEKDAYS.map((weekday) => ({ weekday, openTime: '06:00', closeTime: '23:00' })),
  );

  await pitches.create(owner.id, { name: 'Sân 1', type: 5 });
  await pitches.create(owner.id, { name: 'Sân 2', type: 5 });
  const small = await pitches.create(owner.id, { name: 'Sân 3', type: 5 });
  const pitchId = (name: string): string => {
    const pitch = small.find((candidate) => candidate.name === name);
    if (!pitch) throw new Error(`Missing sample pitch ${name}`);
    return pitch.id;
  };
  await pitches.create(owner.id, {
    name: 'Sân 7 (ghép 1 và 2)',
    type: 7,
    componentIds: [pitchId('Sân 1'), pitchId('Sân 2')],
  });

  await app.get(PricesService).replace(
    owner.id,
    WEEKDAYS.flatMap((day) => [
      { pitchType: 5, day, startTime: '06:00', endTime: '17:00', pricePerHour: 200_000 },
      { pitchType: 5, day, startTime: '17:00', endTime: '23:00', pricePerHour: 350_000 },
      { pitchType: 7, day, startTime: '06:00', endTime: '17:00', pricePerHour: 400_000 },
      { pitchType: 7, day, startTime: '17:00', endTime: '23:00', pricePerHour: 650_000 },
    ]),
  );
  await app.get(DepositSettingsService).save(owner.id, {
    depositPercent: 30,
    cancelBeforeHours: 24,
    bankBin: '970436',
    bankAccountNumber: '0123456789',
    bankAccountName: 'CHU SAN MAU',
  });
  await venues.setVisibility(owner.id, true);

  const bookings = app.get(BookingsService);
  const tomorrow = addDays(toVietnamTime(new Date()).date, 1);
  const at = (hour: number) => new Date(startOfDay(tomorrow).getTime() + hour * 3_600_000);
  await bookings.createWalkIn(owner.id, {
    pitchId: pitchId('Sân 1'),
    startAt: at(18),
    endAt: at(19.5),
    customerName: 'Anh Nam',
    customerPhone: '+84900000004',
  });
  await bookings.createWalkIn(owner.id, {
    pitchId: pitchId('Sân 3'),
    startAt: at(19),
    endAt: at(20),
    customerName: 'Chị Hoa',
  });
  await bookings.createBlock(owner.id, {
    pitchId: pitchId('Sân 3'),
    startAt: at(8),
    endAt: at(10),
    reason: 'Bảo trì mặt cỏ',
  });
}
