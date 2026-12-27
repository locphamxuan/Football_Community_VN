import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { escapeLike } from '../../common/pagination/filters.js';
import { type Page, toPage } from '../../common/pagination/pagination.js';
import {
  DAY_MINUTES,
  MINUTE_MS,
  nextWeekday,
  previousWeekday,
  STEP_MINUTES,
  type TimeRange,
  toVietnamTime,
  type Weekday,
} from '../../common/time/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { FileStorage } from '../../integrations/storage/file.storage.js';
import { OccupanciesService } from '../occupancies/occupancies.service.js';
import { SystemConfigService } from '../system-config/system-config.service.js';
import { MAX_PRICE } from '../venues/prices.dto.js';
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

/** A 30-minute part of a match, on its own calendar day. */
interface MatchStep {
  weekday: Weekday;
  minute: number;
  isHoliday: boolean;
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
    let steps: MatchStep[] = [];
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
      steps = await this.matchSteps(startAt, duration);
      available = this.availableSql(startAt, duration, this.pitchFilters(query, steps));
    } else if (query.availableOnly) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'TIME_REQUIRED',
        'Hãy chọn giờ đá và thời lượng để lọc sân còn trống',
      );
    }

    const order = this.orderSql(query);
    const matching = Prisma.sql`
      FROM (
        SELECT v.id, v.name COLLATE "vi-x-icu" AS name, ${available} AS is_available,
          ${this.distanceSql(query)} AS distance,
          (SELECT min(r.price_per_hour) FROM price_rules r JOIN pitches p
            ON p.venue_id = r.venue_id AND p.type = r.pitch_type
            WHERE r.venue_id = v.id) AS price
        FROM venues v
        JOIN wards w ON w.id = v.ward_id
        JOIN areas a ON a.id = w.area_id
        WHERE ${Prisma.join(this.venueFilters(query, steps), ' AND ')}
      ) candidate
      ${query.availableOnly ? Prisma.sql`WHERE is_available` : Prisma.empty}`;
    const found = await this.prisma.$queryRaw<FoundVenue[]>`
      SELECT id, distance, is_available AS "isAvailable", count(*) OVER ()::int AS total
      ${matching}
      ORDER BY ${order}, name, id
      LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`;
    // A page after the last one has no row to read the total from.
    const total = found[0]?.total ?? (query.page > 1 ? await this.count(matching) : 0);
    return toPage(await this.toSummaries(found), total, query);
  }

  private async count(matching: Prisma.Sql): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total ${matching}`;
    return row?.total ?? 0;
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
      prices: venue.priceRules.filter(({ pitchType }) => types.includes(pitchType)).map(toPriceDto),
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

  /** The parts of a match that can have different prices. */
  private async matchSteps(startAt: Date, duration: number): Promise<MatchStep[]> {
    const holidays = await this.venues.getHolidays();
    return Array.from({ length: duration / STEP_MINUTES }, (_, index) => {
      const time = new Date(startAt.getTime() + index * STEP_MINUTES * MINUTE_MS);
      const { date, weekday, minute } = toVietnamTime(time);
      return { weekday, minute, isHoliday: holidays.has(date) };
    });
  }

  private venueFilters(query: SearchVenuesQuery, steps: MatchStep[]): Prisma.Sql[] {
    const { q, provinceId, areaId, wardId } = query;
    const filters = [Prisma.sql`v.is_visible`];
    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      filters.push(Prisma.sql`(v.name ILIKE ${pattern} OR v.address ILIKE ${pattern})`);
    }
    if (provinceId) filters.push(Prisma.sql`a.province_id = ${provinceId}::uuid`);
    if (areaId) filters.push(Prisma.sql`a.id = ${areaId}::uuid`);
    if (wardId) filters.push(Prisma.sql`w.id = ${wardId}::uuid`);
    const pitchFilters = this.pitchFilters(query, steps);
    if (pitchFilters.length > 0) {
      filters.push(Prisma.sql`EXISTS (
        SELECT 1 FROM pitches p
        WHERE p.venue_id = v.id AND ${Prisma.join(pitchFilters, ' AND ')})`);
    }
    return filters;
  }

  /** Conditions on one pitch `p`, so its type, price and free time are checked together. */
  private pitchFilters(query: SearchVenuesQuery, steps: MatchStep[]): Prisma.Sql[] {
    const { pitchType, minPrice, maxPrice } = query;
    const filters: Prisma.Sql[] = [];
    if (pitchType !== undefined) filters.push(Prisma.sql`p.type = ${pitchType}`);
    if (minPrice !== undefined || maxPrice !== undefined) {
      const inRange = (price: Prisma.Sql) => Prisma.sql`
        ${price} BETWEEN ${minPrice ?? 0}::int AND ${maxPrice ?? MAX_PRICE}::int`;
      filters.push(
        steps.length > 0
          ? Prisma.sql`(${inRange(this.matchPriceSql(steps))})`
          : Prisma.sql`EXISTS (
              SELECT 1 FROM price_rules r
              WHERE r.venue_id = p.venue_id AND r.pitch_type = p.type
                AND ${inRange(Prisma.sql`r.price_per_hour`)})`,
      );
    }
    return filters;
  }

  /** Average hourly price of a match, or null without a price. Same rules as calculatePrice. */
  private matchPriceSql(steps: MatchStep[]): Prisma.Sql {
    const values = steps.map(
      ({ weekday, minute, isHoliday }) =>
        Prisma.sql`(${weekday}::"DayType", ${minute}::int, ${isHoliday}::boolean)`,
    );
    return Prisma.sql`(
      SELECT CASE WHEN count(step_price.price) = count(*) THEN avg(step_price.price) END
      FROM (
        SELECT (
          SELECT r.price_per_hour FROM price_rules r
          WHERE r.venue_id = p.venue_id AND r.pitch_type = p.type
            AND (r.day = step.weekday OR (step.is_holiday AND r.day = 'HOLIDAY'))
            AND r.start_minute <= step.minute AND step.minute < r.end_minute
          ORDER BY r.day = 'HOLIDAY' DESC
          LIMIT 1
        ) AS price
        FROM (VALUES ${Prisma.join(values)}) AS step (weekday, minute, is_holiday)
      ) step_price
    )`;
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
  private availableSql(startAt: Date, duration: number, pitchFilters: Prisma.Sql[]): Prisma.Sql {
    const { weekday, minute } = toVietnamTime(startAt);
    const endAt = new Date(startAt.getTime() + duration * MINUTE_MS);
    const usable = [
      Prisma.sql`p.venue_id = v.id`,
      Prisma.sql`p.status = 'ACTIVE'`,
      ...pitchFilters,
    ];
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
        WHERE ${Prisma.join(usable, ' AND ')}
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
        priceRules: { select: { pitchType: true, pricePerHour: true } },
      },
    });
    const byId = new Map(venues.map((venue) => [venue.id, venue]));
    return found.flatMap(({ id, distance, isAvailable }) => {
      const venue = byId.get(id);
      if (!venue) return [];
      const pitchTypes = venue.pitches.map(({ type }) => type);
      const prices = venue.priceRules
        .filter(({ pitchType }) => pitchTypes.includes(pitchType))
        .map(({ pricePerHour }) => pricePerHour);
      const [cover] = venue.images;
      return {
        id,
        name: venue.name,
        address: venue.address,
        location: toLocation(venue),
        coverUrl: cover ? this.storage.publicUrl(cover.storageKey) : null,
        pitchTypes,
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        distanceMeters: distance === null ? null : Math.round(distance),
        isAvailable,
      };
    });
  }
}
