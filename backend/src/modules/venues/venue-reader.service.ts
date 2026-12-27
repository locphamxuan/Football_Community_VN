import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { type FullVenue, VENUE_PARTS } from './completeness.js';
import { venueNotFound } from './venue-editor.service.js';

/** Read access to venues for other modules. */
@Injectable()
export class VenueReader {
  constructor(private readonly prisma: PrismaService) {}

  async getVisible(id: string): Promise<FullVenue> {
    const venue = await this.prisma.venue.findFirst({
      where: { id, isVisible: true },
      include: VENUE_PARTS,
    });
    if (!venue) throw venueNotFound();
    return venue;
  }

  /**
   * Reads the venue and keeps its pitches, hours and prices from changing until the transaction
   * ends. Many bookings can hold this lock together; VenueEditor waits for them.
   */
  async lockOwned(tx: Prisma.TransactionClient, ownerId: string): Promise<FullVenue> {
    await tx.$queryRaw`SELECT 1 FROM venues WHERE owner_id = ${ownerId}::uuid FOR SHARE`;
    const venue = await tx.venue.findUnique({ where: { ownerId }, include: VENUE_PARTS });
    if (!venue) throw venueNotFound();
    return venue;
  }

  async getHolidays(): Promise<ReadonlySet<string>> {
    const holidays = await this.prisma.holiday.findMany();
    return new Set(holidays.map(({ date }) => date.toISOString().slice(0, 10)));
  }
}
