import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import type { TimeRange } from '../../common/time/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';

export interface BusyRange extends TimeRange {
  unitPitchId: string;
}

export interface UpcomingBooking extends TimeRange {
  /** The pitch that was booked, which may be a combined pitch. */
  pitchId: string;
  unitPitchId: string;
}

type Owner = { bookingId: string } | { blockId: string };

/** Owns the table that decides whether a pitch is free. Ranges are [start, end). */
@Injectable()
export class OccupanciesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Takes every physical pitch or fails. Postgres decides who comes first: ON CONFLICT waits for
   * a competing transaction, then skips the row. Units are sorted so that two requests for the
   * same combined pitch never wait for each other.
   */
  async reserve(
    tx: Prisma.TransactionClient,
    pitchId: string,
    unitIds: string[],
    { startAt, endAt }: TimeRange,
    owner: Owner,
  ): Promise<void> {
    const bookingId = 'bookingId' in owner ? owner.bookingId : null;
    const blockId = 'blockId' in owner ? owner.blockId : null;
    const inserted = await tx.$executeRaw`
      INSERT INTO occupancies (unit_pitch_id, pitch_id, during, booking_id, block_id)
      SELECT unit_id, ${pitchId}::uuid, tstzrange(${startAt}, ${endAt}),
             ${bookingId}::uuid, ${blockId}::uuid
      FROM unnest(${unitIds}::uuid[]) AS unit_id
      ORDER BY unit_id
      ON CONFLICT DO NOTHING`;
    if (inserted !== unitIds.length) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'SLOT_UNAVAILABLE',
        'Khung giờ này đã có người đặt hoặc đang bị khóa',
      );
    }
  }

  async releaseBooking(tx: Prisma.TransactionClient, bookingId: string): Promise<void> {
    await tx.occupancy.updateMany({ where: { bookingId }, data: { active: false } });
  }

  findBusy(unitIds: string[], { startAt, endAt }: TimeRange): Promise<BusyRange[]> {
    return this.prisma.$queryRaw<BusyRange[]>`
      SELECT unit_pitch_id AS "unitPitchId", lower(during) AS "startAt", upper(during) AS "endAt"
      FROM occupancies
      WHERE active AND unit_pitch_id = ANY(${unitIds}::uuid[])
        AND during && tstzrange(${startAt}, ${endAt})`;
  }

  /** Bookings that have not ended, one row per physical pitch. */
  findUpcomingBookings(
    tx: Prisma.TransactionClient,
    unitIds: string[],
  ): Promise<UpcomingBooking[]> {
    return tx.$queryRaw<UpcomingBooking[]>`
      SELECT pitch_id AS "pitchId", unit_pitch_id AS "unitPitchId",
             lower(during) AS "startAt", upper(during) AS "endAt"
      FROM occupancies
      WHERE active AND booking_id IS NOT NULL AND unit_pitch_id = ANY(${unitIds}::uuid[])
        AND during && tstzrange(now(), NULL)
      ORDER BY lower(during)`;
  }
}
