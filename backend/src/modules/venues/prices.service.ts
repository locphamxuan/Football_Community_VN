import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import {
  DAY_MINUTES,
  formatClock,
  parseClock,
  parseEndClock,
  toVietnamTime,
} from '../../common/time/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type FullVenue, venuePriceGaps } from './completeness.js';
import type { PriceRuleDto, PricesResponse } from './prices.dto.js';
import { findPriceOverlap, type PriceWindow, type TimeWindow } from './pricing.js';
import { VenueEditor } from './venue-editor.service.js';

const toWindowDto = ({ pitchType, day, startMinute, endMinute }: TimeWindow) => ({
  pitchType,
  day,
  startTime: formatClock(startMinute),
  endTime: formatClock(endMinute),
});

@Injectable()
export class PricesService {
  constructor(
    private readonly editor: VenueEditor,
    private readonly prisma: PrismaService,
  ) {}

  async get(ownerId: string): Promise<PricesResponse> {
    return this.toResponse(await this.editor.load(ownerId));
  }

  /** Replaces the whole table. Existing bookings keep the price copied when they were made. */
  async replace(ownerId: string, dtos: PriceRuleDto[]): Promise<PricesResponse> {
    const rules = dtos.map((dto) => this.toRule(dto));
    const overlap = findPriceOverlap(rules);
    if (overlap) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'PRICES_OVERLAP',
        'Có hai khung giá trùng giờ',
        toWindowDto(overlap),
      );
    }
    const venue = await this.editor.edit(ownerId, async (tx, { id: venueId }) => {
      await tx.priceRule.deleteMany({ where: { venueId } });
      await tx.priceRule.createMany({ data: rules.map((rule) => ({ ...rule, venueId })) });
    });
    return this.toResponse(venue);
  }

  private toRule({ pitchType, day, startTime, endTime, pricePerHour }: PriceRuleDto): PriceWindow {
    const startMinute = parseClock(startTime);
    const endMinute = parseEndClock(endTime, startMinute);
    if (endMinute > DAY_MINUTES) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'PRICE_CROSSES_MIDNIGHT',
        'Khung giá phải nằm trong một ngày, hãy tách phần sau nửa đêm sang ngày hôm sau',
        { pitchType, day, startTime, endTime },
      );
    }
    return { pitchType, day, startMinute, endMinute, pricePerHour };
  }

  private async toResponse(venue: FullVenue): Promise<PricesResponse> {
    const today = new Date(toVietnamTime(new Date()).date);
    const holidays = await this.prisma.holiday.findMany({
      where: { date: { gte: today } },
      orderBy: { date: 'asc' },
    });
    return {
      rules: venue.priceRules.map((rule) => ({
        ...toWindowDto(rule),
        pricePerHour: rule.pricePerHour,
      })),
      gaps: venuePriceGaps(venue).map(toWindowDto),
      holidays: holidays.map(({ date, name }) => ({ date: date.toISOString().slice(0, 10), name })),
    };
  }
}
