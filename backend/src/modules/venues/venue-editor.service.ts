import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { UpcomingBooking } from '../occupancies/occupancies.service.js';
import { findMissingItems, type FullVenue, VENUE_PARTS } from './completeness.js';

export const venueNotFound = () =>
  new AppException(HttpStatus.NOT_FOUND, 'VENUE_NOT_FOUND', 'Không tìm thấy cụm sân');

/** QT-08: the owner must move or cancel these bookings first. */
export const bookingsAffected = (bookings: UpcomingBooking[]) =>
  new AppException(
    HttpStatus.CONFLICT,
    'BOOKINGS_AFFECTED',
    'Còn lượt đặt chưa đá bị ảnh hưởng, hãy đổi sân hoặc hủy trước',
    bookings.map(({ pitchId, startAt, endAt }) => ({ pitchId, startAt, endAt })),
  );

/** The only way to read or change a venue as its owner, so nobody can reach another venue. */
@Injectable()
export class VenueEditor {
  constructor(private readonly prisma: PrismaService) {}

  async load(ownerId: string): Promise<FullVenue> {
    const venue = await this.prisma.venue.findUnique({ where: { ownerId }, include: VENUE_PARTS });
    if (!venue) throw venueNotFound();
    return venue;
  }

  /**
   * Runs one change at a time per venue. A visible venue must stay complete, so a change that
   * would leave it incomplete is rolled back.
   */
  edit(
    ownerId: string,
    change: (tx: Prisma.TransactionClient, venue: FullVenue) => Promise<unknown>,
  ): Promise<FullVenue> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM venues WHERE owner_id = ${ownerId}::uuid FOR UPDATE`;
      const read = () => tx.venue.findUnique({ where: { ownerId }, include: VENUE_PARTS });
      const before = await read();
      if (!before) throw venueNotFound();
      await change(tx, before);
      const after = await read();
      if (!after) throw venueNotFound();

      const missing = after.isVisible ? findMissingItems(after) : [];
      if (missing.length > 0) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'VENUE_INCOMPLETE',
          'Cụm sân chưa đủ thông tin để hiển thị',
          { missing },
        );
      }
      return after;
    });
  }
}
