import { DayType } from '../../generated/prisma/enums.js';

export const DAY_MINUTES = 24 * 60;
/** Opening hours, prices and bookings all start and end on this step (QT-04). */
export const STEP_MINUTES = 30;
export const WEEKDAYS = [
  DayType.MONDAY,
  DayType.TUESDAY,
  DayType.WEDNESDAY,
  DayType.THURSDAY,
  DayType.FRIDAY,
  DayType.SATURDAY,
  DayType.SUNDAY,
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const MINUTE_MS = 60 * 1000;

/** [startAt, endAt): a match that ends at 19:00 does not touch one that starts at 19:00. */
export interface TimeRange {
  startAt: Date;
  endAt: Date;
}

const VIETNAM_OFFSET_MS = 7 * 60 * MINUTE_MS;

export const nextWeekday = (day: Weekday): Weekday =>
  WEEKDAYS[(WEEKDAYS.indexOf(day) + 1) % WEEKDAYS.length] ?? DayType.MONDAY;

export const previousWeekday = (day: Weekday): Weekday =>
  WEEKDAYS.at(WEEKDAYS.indexOf(day) - 1) ?? DayType.SUNDAY;

/** Midnight in Vietnam at the start of a day such as "2027-01-31". */
export const startOfDay = (date: string): Date => new Date(`${date}T00:00:00+07:00`);

export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * DAY_MINUTES * MINUTE_MS).toISOString().slice(0, 10);

/** "18:30" to minutes from midnight. */
export function parseClock(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

/** The end of a range. An end at or before the start is on the next day, so "00:00" is midnight. */
export function parseEndClock(time: string, startMinute: number): number {
  const minute = parseClock(time);
  return minute > startMinute ? minute : minute + DAY_MINUTES;
}

export function formatClock(minute: number): string {
  const inDay = minute % DAY_MINUTES;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(inDay / 60))}:${pad(inDay % 60)}`;
}

/** Vietnam has no daylight saving time, so a fixed offset is exact. */
export function toVietnamTime(instant: Date): { date: string; weekday: Weekday; minute: number } {
  const local = new Date(instant.getTime() + VIETNAM_OFFSET_MS);
  return {
    date: local.toISOString().slice(0, 10),
    weekday: WEEKDAYS[(local.getUTCDay() + 6) % 7] ?? DayType.MONDAY,
    minute: local.getUTCHours() * 60 + local.getUTCMinutes(),
  };
}
