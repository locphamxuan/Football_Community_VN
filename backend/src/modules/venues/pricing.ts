import {
  DAY_MINUTES,
  nextWeekday,
  STEP_MINUTES,
  toVietnamTime,
  WEEKDAYS,
  type Weekday,
} from '../../common/time/clock.js';
import { DayType } from '../../generated/prisma/enums.js';

export interface PriceWindow {
  pitchType: number;
  day: DayType;
  startMinute: number;
  endMinute: number;
  pricePerHour: number;
}

export interface OpeningHours {
  weekday: DayType;
  openMinute: number;
  closeMinute: number;
}

export type TimeWindow = Pick<PriceWindow, 'pitchType' | 'day' | 'startMinute' | 'endMinute'>;

const STEP_MS = STEP_MINUTES * 60 * 1000;

const findRule = (rules: PriceWindow[], pitchType: number, day: DayType, minute: number) =>
  rules.find(
    (rule) =>
      rule.pitchType === pitchType &&
      rule.day === day &&
      rule.startMinute <= minute &&
      minute < rule.endMinute,
  );

/**
 * Price of a booking in VND, or null when part of it has no price (CS-05). Each step uses the
 * price of its own time and calendar day. Holidays without a price use the weekday price.
 */
export function calculatePrice(
  rules: PriceWindow[],
  holidays: ReadonlySet<string>,
  pitchType: number,
  start: Date,
  end: Date,
): number | null {
  let total = 0;
  for (let time = start.getTime(); time < end.getTime(); time += STEP_MS) {
    const { date, weekday, minute } = toVietnamTime(new Date(time));
    const holidayRule = holidays.has(date)
      ? findRule(rules, pitchType, DayType.HOLIDAY, minute)
      : undefined;
    const rule = holidayRule ?? findRule(rules, pitchType, weekday, minute);
    if (!rule) return null;
    total += (rule.pricePerHour * STEP_MINUTES) / 60;
  }
  return total;
}

/** Opening hours split at midnight, because prices belong to calendar days. */
function openWindows(hours: OpeningHours[]): Omit<TimeWindow, 'pitchType'>[] {
  return hours.flatMap(({ weekday, openMinute, closeMinute }) => [
    { day: weekday, startMinute: openMinute, endMinute: Math.min(closeMinute, DAY_MINUTES) },
    ...(closeMinute > DAY_MINUTES
      ? [
          {
            day: nextWeekday(weekday as Weekday),
            startMinute: 0,
            endMinute: closeMinute - DAY_MINUTES,
          },
        ]
      : []),
  ]);
}

/** Opening times that have no price. */
export function findPriceGaps(
  rules: PriceWindow[],
  hours: OpeningHours[],
  pitchTypes: number[],
): TimeWindow[] {
  return pitchTypes.flatMap((pitchType) =>
    openWindows(hours).flatMap(({ day, startMinute, endMinute }) => {
      const gaps: TimeWindow[] = [];
      let covered = startMinute;
      const addGap = (until: number) => {
        if (until > covered) gaps.push({ pitchType, day, startMinute: covered, endMinute: until });
      };
      const sameDay = rules
        .filter((rule) => rule.pitchType === pitchType && rule.day === day)
        .sort((a, b) => a.startMinute - b.startMinute);
      for (const rule of sameDay) {
        addGap(Math.min(rule.startMinute, endMinute));
        covered = Math.max(covered, rule.endMinute);
      }
      addGap(endMinute);
      return gaps;
    }),
  );
}

/** Finds a rule that covers the same time as another rule for the same pitch type and day. */
export function findPriceOverlap(rules: PriceWindow[]): PriceWindow | undefined {
  return rules.find((rule, index) =>
    rules
      .slice(0, index)
      .some(
        (other) =>
          other.pitchType === rule.pitchType &&
          other.day === rule.day &&
          other.startMinute < rule.endMinute &&
          rule.startMinute < other.endMinute,
      ),
  );
}

/** Finds a day that opens before the previous day has closed. */
export function findHoursOverlap(hours: OpeningHours[]): Weekday | undefined {
  const byDay = new Map(hours.map((entry) => [entry.weekday, entry]));
  return WEEKDAYS.map(nextWeekday).find((day) => {
    const previous = hours.find(({ weekday }) => nextWeekday(weekday as Weekday) === day);
    const current = byDay.get(day);
    return previous && current && previous.closeMinute - DAY_MINUTES > current.openMinute;
  });
}
