import { randomInt } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { containsPhone, containsText, inDays } from '../../common/pagination/filters.js';
import { type Page, toPage } from '../../common/pagination/pagination.js';
import { addDays, MINUTE_MS, startOfDay, type TimeRange } from '../../common/time/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Booking, Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { OccupanciesService } from '../occupancies/occupancies.service.js';
import { SystemConfigService } from '../system-config/system-config.service.js';
import type { FullVenue } from '../venues/completeness.js';
import { calculatePrice } from '../venues/pricing.js';
import { isOpen, isPitchActive, openRanges, pitchUnits } from '../venues/schedule.js';
import { VenueEditor } from '../venues/venue-editor.service.js';
import { VenueReader } from '../venues/venue-reader.service.js';
import type {
  BlockResponse,
  BookingResponse,
  CalendarQuery,
  CalendarResponse,
  CreateBlockDto,
  CreateWalkInDto,
  ListBookingsQuery,
  ListedBooking,
} from './bookings.dto.js';

/** No 0, O, 1, I or L, because people read the code out loud. */
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_LENGTH = 8;

const createCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(
    '',
  );

const invalidTime = (message: string) =>
  new AppException(HttpStatus.BAD_REQUEST, 'INVALID_TIME', message);

function findPitch(venue: FullVenue, pitchId: string): FullVenue['pitches'][number] {
  const pitch = venue.pitches.find(({ id }) => id === pitchId);
  if (!pitch) {
    throw new AppException(HttpStatus.NOT_FOUND, 'PITCH_NOT_FOUND', 'Không tìm thấy sân con');
  }
  return pitch;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly occupancies: OccupanciesService,
    private readonly venues: VenueReader,
    private readonly editor: VenueEditor,
    private readonly config: SystemConfigService,
    private readonly audit: AuditService,
  ) {}

  /** CS-08. A walk-in is booked at once and needs no deposit (QT-26). */
  async createWalkIn(ownerId: string, dto: CreateWalkInDto): Promise<BookingResponse> {
    const [maxDays, holidays] = await Promise.all([
      this.config.get('booking_max_days_ahead'),
      this.venues.getHolidays(),
    ]);
    const booking = await this.prisma.$transaction(async (tx) => {
      const venue = await this.venues.lockOwned(tx, ownerId);
      const pitch = findPitch(venue, dto.pitchId);
      this.assertWalkInTime(venue, dto, maxDays);
      if (!isPitchActive(venue, pitch)) {
        throw new AppException(HttpStatus.CONFLICT, 'PITCH_INACTIVE', 'Sân con đang bảo trì');
      }
      const totalAmount = calculatePrice(
        venue.priceRules,
        holidays,
        pitch.type,
        dto.startAt,
        dto.endAt,
      );
      if (totalAmount === null) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'PRICE_NOT_SET',
          'Khung giờ này chưa có giá, hãy bổ sung bảng giá trước',
        );
      }
      const created = await tx.booking.create({
        data: {
          code: createCode(),
          pitchId: pitch.id,
          source: 'WALK_IN',
          status: 'BOOKED',
          customerName: dto.customerName,
          customerPhone: dto.customerPhone,
          startAt: dto.startAt,
          endAt: dto.endAt,
          totalAmount,
        },
      });
      await this.occupancies.reserve(tx, pitch.id, pitchUnits(pitch), dto, {
        bookingId: created.id,
      });
      await this.audit.record(tx, {
        actorId: ownerId,
        action: 'booking.create',
        entity: 'booking',
        entityId: created.id,
        after: { status: created.status, source: created.source, totalAmount },
      });
      return created;
    });
    return this.toBooking(booking);
  }

  /** DS-06. Frees the time at once. */
  async cancelByOwner(ownerId: string, id: string, reason: string): Promise<BookingResponse> {
    const booking = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM bookings WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.booking.findFirst({
        where: { id, pitch: { venue: { ownerId } } },
      });
      if (!current) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'BOOKING_NOT_FOUND',
          'Không tìm thấy lượt đặt',
        );
      }
      if (current.status !== 'BOOKED' || current.endAt <= new Date()) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'BOOKING_NOT_CANCELLABLE',
          'Chỉ hủy được lượt đặt chưa đá xong',
        );
      }
      const cancelled = await tx.booking.update({
        where: { id },
        data: { status: 'CANCELLED', cancelReason: reason },
      });
      await this.occupancies.releaseBooking(tx, id);
      await this.audit.record(tx, {
        actorId: ownerId,
        action: 'booking.cancel',
        entity: 'booking',
        entityId: id,
        before: { status: current.status },
        after: { status: cancelled.status },
        reason,
      });
      return cancelled;
    });
    return this.toBooking(booking);
  }

  /** CS-07. Fails when any part of the time is booked or blocked. */
  async createBlock(ownerId: string, dto: CreateBlockDto): Promise<BlockResponse> {
    if (dto.startAt >= dto.endAt || dto.endAt <= new Date()) {
      throw invalidTime('Giờ kết thúc phải sau giờ bắt đầu và chưa trôi qua');
    }
    return this.prisma.$transaction(async (tx) => {
      const pitch = findPitch(await this.venues.lockOwned(tx, ownerId), dto.pitchId);
      const { id, pitchId, startAt, endAt, reason } = await tx.pitchBlock.create({
        data: { pitchId: pitch.id, startAt: dto.startAt, endAt: dto.endAt, reason: dto.reason },
      });
      await this.occupancies.reserve(tx, pitchId, pitchUnits(pitch), dto, { blockId: id });
      return { id, pitchId, startAt, endAt, reason };
    });
  }

  /** The occupancies go with the block. */
  async removeBlock(ownerId: string, id: string): Promise<void> {
    const { count } = await this.prisma.pitchBlock.deleteMany({
      where: { id, pitch: { venue: { ownerId } } },
    });
    if (count === 0) {
      throw new AppException(HttpStatus.NOT_FOUND, 'BLOCK_NOT_FOUND', 'Không tìm thấy giờ khóa');
    }
  }

  /** CS-12. Unlike the calendar it also shows cancelled and expired bookings. */
  async list(ownerId: string, query: ListBookingsQuery): Promise<Page<ListedBooking>> {
    const { q, status, source, pitchId, from, to } = query;
    const where: Prisma.BookingWhereInput = {
      pitch: { venue: { ownerId } },
      pitchId,
      status: { in: status },
      source: { in: source },
      startAt: inDays(from, to),
    };
    if (q) {
      const phone = containsPhone(q);
      where.OR = [
        { code: containsText(q) },
        { customerName: containsText(q) },
        ...(phone ? [{ customerPhone: phone }] : []),
      ];
    }
    const [bookings, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        include: { pitch: { select: { name: true } } },
        orderBy: [{ [query.sortBy]: query.sortOrder }, { startAt: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.booking.count({ where }),
    ]);
    const items = bookings.map((booking) =>
      Object.assign(this.toBooking(booking), {
        pitchName: booking.pitch.name,
        cancelReason: booking.cancelReason,
        createdAt: booking.createdAt,
      }),
    );
    return toPage(items, total, query);
  }

  /** CS-06. */
  async getCalendar(ownerId: string, { from, days }: CalendarQuery): Promise<CalendarResponse> {
    const venue = await this.editor.load(ownerId);
    const range = { startAt: startOfDay(from), endAt: startOfDay(addDays(from, days)) };
    const inRange = {
      pitch: { venueId: venue.id },
      startAt: { lt: range.endAt },
      endAt: { gt: range.startAt },
    } satisfies Prisma.PitchBlockWhereInput;
    const orderBy = { startAt: 'asc' } as const;
    const [bookings, blocks] = await Promise.all([
      this.prisma.booking.findMany({
        where: { ...inRange, status: { notIn: ['CANCELLED', 'EXPIRED'] } },
        orderBy,
      }),
      this.prisma.pitchBlock.findMany({ where: inRange, orderBy }),
    ]);

    const busyPitchIds = (pitchId: string) => {
      const units = pitchUnits(findPitch(venue, pitchId));
      return venue.pitches
        .filter((pitch) => pitchUnits(pitch).some((unit) => units.includes(unit)))
        .map(({ id }) => id);
    };
    return {
      pitches: venue.pitches.map((pitch) => ({
        id: pitch.id,
        name: pitch.name,
        type: pitch.type,
        isActive: isPitchActive(venue, pitch),
      })),
      openRanges: openRanges(venue.hours, from, addDays(from, days - 1))
        .filter(({ startAt, endAt }) => startAt < range.endAt && endAt > range.startAt)
        .map(({ startAt, endAt }) => ({ startAt, endAt })),
      bookings: bookings.map((booking) =>
        Object.assign(this.toBooking(booking), { busyPitchIds: busyPitchIds(booking.pitchId) }),
      ),
      blocks: blocks.map(({ id, pitchId, startAt, endAt, reason }) => ({
        id,
        pitchId,
        startAt,
        endAt,
        reason,
        busyPitchIds: busyPitchIds(pitchId),
      })),
    };
  }

  /** Owners may enter a match that is being played, but not one that has ended (QT-03 to QT-05). */
  private assertWalkInTime(venue: FullVenue, range: TimeRange, maxDays: number): void {
    const { startAt, endAt } = range;
    const duration = (endAt.getTime() - startAt.getTime()) / MINUTE_MS;
    if (!venue.allowedDurations.includes(duration)) {
      throw invalidTime('Cụm sân không mở thời lượng này');
    }
    if (endAt <= new Date()) throw invalidTime('Khung giờ này đã qua');
    if (startAt.getTime() > Date.now() + maxDays * 24 * 60 * MINUTE_MS) {
      throw invalidTime(`Chỉ đặt trước tối đa ${String(maxDays)} ngày`);
    }
    if (!isOpen(venue.hours, range)) throw invalidTime('Khung giờ nằm ngoài giờ mở cửa');
  }

  private toBooking(booking: Booking): BookingResponse {
    return {
      id: booking.id,
      code: booking.code,
      pitchId: booking.pitchId,
      source: booking.source,
      status: booking.status,
      customerName: booking.customerName,
      customerPhone: booking.customerPhone,
      startAt: booking.startAt,
      endAt: booking.endAt,
      totalAmount: booking.totalAmount,
    };
  }
}
