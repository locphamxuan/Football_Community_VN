import { describe, expect, it } from 'vitest';
import { DayType } from '../../src/generated/prisma/enums.js';
import {
  calculatePrice,
  findHoursOverlap,
  findPriceGaps,
  findPriceOverlap,
  type PriceWindow,
} from '../../src/modules/venues/pricing.js';

const rule = (day: DayType, start: number, end: number, pricePerHour: number): PriceWindow => ({
  pitchType: 5,
  day,
  startMinute: start * 60,
  endMinute: end * 60,
  pricePerHour,
});
const at = (time: string) => new Date(`${time}+07:00`);

describe('calculatePrice (CS-05)', () => {
  // 2027-04-29 is a Thursday, 30 April is a public holiday.
  const rules = [
    rule('THURSDAY', 6, 17, 200_000),
    rule('THURSDAY', 17, 24, 300_000),
    rule('FRIDAY', 0, 24, 250_000),
    rule('HOLIDAY', 0, 12, 500_000),
  ];
  const holidays = new Set(['2027-04-30']);
  const price = (start: string, end: string, days = holidays) =>
    calculatePrice(rules, days, 5, at(start), at(end));

  it.each([
    ['one price window', '2027-04-29T18:00', '2027-04-29T19:30', 450_000],
    ['two price windows', '2027-04-29T16:30', '2027-04-29T18:00', 400_000],
    ['midnight into a holiday', '2027-04-29T23:30', '2027-04-30T00:30', 400_000],
    ['a holiday hour without its own price', '2027-04-30T11:30', '2027-04-30T12:30', 375_000],
  ])('prices each part by its own window: %s', (_, start, end, expected) => {
    expect(price(start, end)).toBe(expected);
  });

  it('uses the weekday price on ordinary days', () => {
    expect(price('2027-04-30T08:00', '2027-04-30T09:00', new Set())).toBe(250_000);
  });

  it('returns null when part of the time or the pitch type has no price', () => {
    expect(price('2027-04-29T05:30', '2027-04-29T06:30')).toBeNull();
    const [start, end] = [at('2027-04-29T18:00'), at('2027-04-29T19:00')];
    expect(calculatePrice(rules, holidays, 7, start, end)).toBeNull();
  });
});

describe('findPriceGaps', () => {
  const overnight = [{ weekday: DayType.SUNDAY, openMinute: 18 * 60, closeMinute: 26 * 60 }];

  it('checks the hours after midnight against the next day', () => {
    expect(findPriceGaps([rule('SUNDAY', 18, 24, 1000)], overnight, [5])).toEqual([
      { pitchType: 5, day: 'MONDAY', startMinute: 0, endMinute: 120 },
    ]);
    const covered = [rule('SUNDAY', 18, 24, 1000), rule('MONDAY', 0, 2, 1000)];
    expect(findPriceGaps(covered, overnight, [5])).toEqual([]);
  });

  it('finds gaps before, between and after windows, for each pitch type', () => {
    const hours = [{ weekday: DayType.MONDAY, openMinute: 6 * 60, closeMinute: 22 * 60 }];
    const rules = [rule('MONDAY', 18, 20, 1000), rule('MONDAY', 8, 12, 1000)];
    const gaps = findPriceGaps(rules, hours, [5, 7]);
    expect(gaps.map((g) => [g.pitchType, g.startMinute / 60, g.endMinute / 60])).toEqual([
      [5, 6, 8],
      [5, 12, 18],
      [5, 20, 22],
      [7, 6, 22],
    ]);
  });
});

describe('overlaps', () => {
  it('lets price windows touch but not overlap', () => {
    const morning = rule('MONDAY', 6, 12, 1000);
    expect(findPriceOverlap([morning, rule('MONDAY', 12, 18, 1000)])).toBeUndefined();
    const late = rule('MONDAY', 11, 18, 1000);
    expect(findPriceOverlap([morning, late])).toBe(late);
    expect(findPriceOverlap([morning, { ...late, pitchType: 7 }])).toBeUndefined();
  });

  it('finds a Monday that opens before the Sunday night shift ends', () => {
    const sunday = { weekday: DayType.SUNDAY, openMinute: 18 * 60, closeMinute: 26 * 60 };
    const monday = (open: number) => ({
      weekday: DayType.MONDAY,
      openMinute: open * 60,
      closeMinute: 22 * 60,
    });
    expect(findHoursOverlap([sunday, monday(1)])).toBe('MONDAY');
    expect(findHoursOverlap([sunday, monday(2)])).toBeUndefined();
  });
});
