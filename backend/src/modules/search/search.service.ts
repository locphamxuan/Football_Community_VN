import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { escapeLike } from '../../common/pagination/filters.js';
import { type Page, toPage } from '../../common/pagination/pagination.js';
import {
  DAY_MINUTES,
  MINUTE_MS,
  nextWeekday,
  previousWeekday,
  type TimeRange,
  toVietnamTime,
} from '../../common/time/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { FileStorage } from '../../integrations/storage/file.storage.js';
import { OccupanciesService } from '../occupancies/occupancies.service.js';
import { SystemConfigService } from '../system-config/system-config.service.js';
import { calculatePrice } from '../venues/pricing.js';
import { isPitchActive, listSlots, pitchUnits } from '../venues/schedule.js';
import { VenueReader } from '../venues/venue-reader.service.js';
import { toHoursDto, toLocation, toPriceDto } from '../venues/venue-views.js';
import type {
  AvailabilityQuery,
  SearchVenuesQuery,
  SlotResponse,
  VenueDetail,
  VenueSummary,
} from './search.dto.js';

interface FoundVenue {
  id: string;
  distance: number | null;
  isAvailable: boolean | null;
  total: number;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly venues: VenueReader,
    private readonly occupancies: OccupanciesService,
    private readonly storage: FileStorage,
    private readonly config: SystemConfigService,
  ) {}

  /** SB-01 to SB-03. Filters, sorts and pages in the database. */
  async search(query: SearchVenuesQuery): Promise<Page<VenueSummary>> {
    const { startAt, duration } = query;
    let available = Prisma.sql`NULL::boolean`;
    if (startAt && duration !== undefined) {
      const window = await this.bookingWindow();
      if (startAt < window.startAt || startAt > window.endAt) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'INVALID_TIME',
          'Giờ đá quá gần hoặc quá xa so với hiện tại',
          window,
        );
      }
      available = this.availableSql(startAt, duration, query.pitchType);
    } else if (query.availableOnly) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'TIME_REQUIRED',
        'Hãy chọn giờ đá và thời lượng để lọc sân còn trống',
      );
    }

    const order = this.orderSql(query);
    const find = (limit: number, offset: number) => this.prisma.$queryRaw<FoundVenue[]>`
      SELECT id, distance, is_available AS "isAvailable", count(*) OVER ()::int AS total
      FROM (
        SELECT v.id, v.name COLLATE "vi-x-icu" AS name, ${available} AS is_available,
          ${this.distanceSql(query)} AS distance,
          (SELECT min(r.price_per_hour) FROM price_rules r WHERE r.venue_id = v.id) AS price
        FROM venues v
        JOIN wards w ON w.id = v.ward_id
        JOIN areas a ON a.id = w.area_id
        WHERE ${Prisma.join(this.filters(query), ' AND ')}
      ) candidate
      ${query.availableOnly ? Prisma.sql`WHERE is_available` : Prisma.empty}
      ORDER BY ${order}, name, id
      LIMIT ${limit} OFFSET ${offset}`;

    const found = await find(query.pageSize, (query.page - 1) * query.pageSize);
    // A page past the end has no row to read the total from.
    const [first] = found.length === 0 && query.page > 1 ? await find(1, 0) : found;
    return toPage(await this.toSummaries(found), first?.total ?? 0, query);
  }

  /** SB-04. */
  async getDetail(id: string): Promise<VenueDetail> {
    const venue = await this.venues.getVisible(id);
    const types = [...new Set(venue.pitches.map(({ type }) => type))];
    return {
      id: venue.id,
      name: venue.name,
      address: venue.address,
      location: toLocation(venue),
      contactPhone: venue.contactPhone,
      imageUrls: venue.images.map(({ storageKey }) => this.storage.publicUrl(storageKey)),
      amenities: venue.amenities,
      allowedDurations: venue.allowedDurations,
      hours: toHoursDto(venue.hours),
      pitches: types.map((type) => ({
        type,
        count: venue.pitches.filter((pitch) => pitch.type === type).length,
      })),
      prices: venue.priceRules.map(toPriceDto),
      depositPercent: venue.depositSettings?.depositPercent ?? null,
      cancelBeforeHours: venue.depositSettings?.cancelBeforeHours ?? null,
    };
  }

  /** SB-05. Says only free or full, never who booked. */
  async getAvailability(id: string, query: AvailabilityQuery): Promise<SlotResponse[]> {
    const { date, pitchType, duration } = query;
    const venue = await this.venues.getVisible(id);
    if (!venue.allowedDurations.includes(duration)) return [];

    const window = await this.bookingWindow();
    const slots = listSlots(venue.hours, date, duration).filter(
      ({ startAt }) => startAt >= window.startAt && startAt <= window.endAt,
    );
    const [first, last] = [slots[0], slots.at(-1)];
    if (!first || !last) return [];

    const pitches = venue.pitches.filter(
      (pitch) => pitch.type === pitchType && isPitchActive(venue, pitch),
    );
    const [busy, holidays] = await Promise.all([
      this.occupancies.findBusy(pitches.flatMap(pitchUnits), {
        startAt: first.startAt,
        endAt: last.endAt,
      }),
      this.venues.getHolidays(),
    ]);
    const isFree = (unitId: string, slot: TimeRange) =>
      !busy.some(
        (range) =>
          range.unitPitchId === unitId && range.startAt < slot.endAt && slot.startAt < range.endAt,
      );
    return slots.map((slot) => ({
      startAt: slot.startAt,
      endAt: slot.endAt,
      isAvailable: pitches.some((pitch) => pitchUnits(pitch).every((unit) => isFree(unit, slot))),
      totalAmount: calculatePrice(venue.priceRules, holidays, pitchType, slot.startAt, slot.endAt),
    }));
  }

  /** When a match booked now may start (QT-05). */
  private async bookingWindow(): Promise<TimeRange> {
    const [minLead, maxDays] = await Promise.all([
      this.config.get('booking_min_lead_minutes'),
      this.config.get('booking_max_days_ahead'),
    ]);
    const now = Date.now();
    return {
      startAt: new Date(now + minLead * MINUTE_MS),
      endAt: new Date(now + maxDays * DAY_MINUTES * MINUTE_MS),
    };
  }

  private orderSql({ sortBy, sortOrder, lat }: SearchVenuesQuery): Prisma.Sql {
    if (sortBy === 'distance' && lat === undefined) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'LOCATION_REQUIRED',
        'Hãy cho biết vị trí của bạn để sắp xếp theo khoảng cách',
      );
    }
    const column = sortBy ?? (lat === undefined ? 'name' : 'distance');
    // Both parts come from fixed lists, never from free text.
    return Prisma.raw(`${column} ${sortOrder}`);
  }

  private filters(query: SearchVenuesQuery): Prisma.Sql[] {
    const { q, provinceId, areaId, wardId, pitchType, minPrice, maxPrice } = query;
    const filters = [Prisma.sql`v.is_visible`];
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      filters.push(Prisma.sql`(v.name ILIKE ${pattern} OR v.address ILIKE ${pattern})`);
    }
    if (provinceId) filters.push(Prisma.sql`a.province_id = ${provinceId}::uuid`);
    if (areaId) filters.push(Prisma.sql`a.id = ${areaId}::uuid`);
    if (wardId) filters.push(Prisma.sql`w.id = ${wardId}::uuid`);
    if (pitchType !== undefined) {
      filters.push(Prisma.sql`EXISTS (
        SELECT 1 FROM pitches p WHERE p.venue_id = v.id AND p.type = ${pitchType})`);
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filters.push(Prisma.sql`EXISTS (
        SELECT 1 FROM price_rules r
        WHERE r.venue_id = v.id
          AND r.pitch_type = COALESCE(${pitchType ?? null}::int, r.pitch_type)
          AND r.price_per_hour >= COALESCE(${minPrice ?? null}::int, 0)
          AND r.price_per_hour <= COALESCE(${maxPrice ?? null}::int, r.price_per_hour))`);
    }
    return filters;
  }

  /** Great-circle distance in meters. */
  private distanceSql({ lat, lng }: SearchVenuesQuery): Prisma.Sql {
    if (lat === undefined || lng === undefined) return Prisma.sql`NULL::float8`;
    return Prisma.sql`2 * 6371000 * asin(sqrt(least(1,
      power(sin(radians(v.lat - ${lat}::float8) / 2), 2)
      + cos(radians(${lat}::float8)) * cos(radians(v.lat))
        * power(sin(radians(v.lng - ${lng}::float8) / 2), 2))))`;
  }

  /** The same rules as the availability page: duration, opening hours, a working and free pitch. */
  private availableSql(startAt: Date, duration: number, pitchType?: number): Prisma.Sql {
    const { weekday, minute } = toVietnamTime(startAt);
    const endAt = new Date(startAt.getTime() + duration * MINUTE_MS);
    return Prisma.sql`(
      ${duration}::int = ANY (v.allowed_durations)
      AND EXISTS (
        SELECT 1 FROM (
          SELECT range_agg(int4range(h.open_minute + d.shift, h.close_minute + d.shift)) AS open
          FROM venue_hours h
          JOIN (VALUES
            (${previousWeekday(weekday)}::"DayType", ${-DAY_MINUTES}::int),
            (${weekday}::"DayType", 0),
            (${nextWeekday(weekday)}::"DayType", ${DAY_MINUTES}::int)
          ) AS d (weekday, shift) ON d.weekday = h.weekday
          WHERE h.venue_id = v.id
        ) hours
        WHERE hours.open @> int4range(${minute}::int, ${minute + duration}::int)
      )
      AND EXISTS (
        SELECT 1 FROM pitches p
        WHERE p.venue_id = v.id AND p.status = 'ACTIVE'
          AND p.type = COALESCE(${pitchType ?? null}::int, p.type)
          AND NOT EXISTS (
            SELECT 1 FROM pitch_components c JOIN pitches u ON u.id = c.component_pitch_id
            WHERE c.combined_pitch_id = p.id AND u.status <> 'ACTIVE'
          )
          AND NOT EXISTS (
            SELECT 1 FROM occupancies o
            WHERE o.active AND o.during && tstzrange(${startAt}, ${endAt})
              AND (o.unit_pitch_id = p.id OR o.unit_pitch_id IN (
                SELECT component_pitch_id FROM pitch_components WHERE combined_pitch_id = p.id))
          )
      )
    )`;
  }

  private async toSummaries(found: FoundVenue[]): Promise<VenueSummary[]> {
    const venues = await this.prisma.venue.findMany({
      where: { id: { in: found.map(({ id }) => id) } },
      include: {
        images: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 1 },
        pitches: { select: { type: true }, distinct: ['type'], orderBy: { type: 'asc' } },
        priceRules: { select: { pricePerHour: true } },
      },
    });
    const byId = new Map(venues.map((venue) => [venue.id, venue]));
    return found.flatMap(({ id, distance, isAvailable }) => {
      const venue = byId.get(id);
      if (!venue) return [];
      const prices = venue.priceRules.map(({ pricePerHour }) => pricePerHour);
      const [cover] = venue.images;
      return {
        id,
        name: venue.name,
        address: venue.address,
        location: toLocation(venue),
        coverUrl: cover ? this.storage.publicUrl(cover.storageKey) : null,
        pitchTypes: venue.pitches.map(({ type }) => type),
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        distanceMeters: distance === null ? null : Math.round(distance),
        isAvailable,
      };
    });
  }
}
