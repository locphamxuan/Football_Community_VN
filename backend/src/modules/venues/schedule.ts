import {
  addDays,
  DAY_MINUTES,
  MINUTE_MS,
  startOfDay,
  STEP_MINUTES,
  type TimeRange,
  toVietnamTime,
} from '../../common/time/clock.js';
import type { FullVenue } from './completeness.js';
import type { OpeningHours } from './pricing.js';

type FullPitch = FullVenue['pitches'][number];

export const pitchUnits = (pitch: FullPitch): string[] =>
  pitch.isCombined ? pitch.components.map(({ componentPitchId }) => componentPitchId) : [pitch.id];

/** A combined pitch cannot be used while one of its components is under maintenance. */
export function isPitchActive(venue: FullVenue, pitch: FullPitch): boolean {
  const units = pitchUnits(pitch);
  return (
    pitch.status === 'ACTIVE' &&
    venue.pitches.every(({ id, status }) => !units.includes(id) || status === 'ACTIVE')
  );
}

/** Opening times that touch the given days. Shifts that meet are joined into one. */
export function openRanges(hours: OpeningHours[], firstDate: string, lastDate: string) {
  const ranges: TimeRange[] = [];
  for (let date = addDays(firstDate, -1); date <= lastDate; date = addDays(date, 1)) {
    const midnight = startOfDay(date);
    const { weekday } = toVietnamTime(midnight);
    const day = hours.find((entry) => entry.weekday === weekday);
    if (!day) continue;
    const startAt = new Date(midnight.getTime() + day.openMinute * MINUTE_MS);
    const endAt = new Date(midnight.getTime() + day.closeMinute * MINUTE_MS);
    const previous = ranges.at(-1);
    if (previous && previous.endAt >= startAt) previous.endAt = endAt;
    else ranges.push({ startAt, endAt });
  }
  return ranges;
}

/** QT-03: the whole match must be inside opening hours, also across midnight. */
export function isOpen(hours: OpeningHours[], { startAt, endAt }: TimeRange): boolean {
  const firstDate = toVietnamTime(startAt).date;
  const lastDate = toVietnamTime(endAt).date;
  return openRanges(hours, firstDate, lastDate).some(
    (range) => range.startAt <= startAt && endAt <= range.endAt,
  );
}

/** Every possible match that starts on the given day. */
export function listSlots(
  hours: OpeningHours[],
  date: string,
  durationMinutes: number,
): TimeRange[] {
  const midnight = startOfDay(date).getTime();
  const ranges = openRanges(hours, date, addDays(date, 1));
  const slots: TimeRange[] = [];
  for (let minute = 0; minute < DAY_MINUTES; minute += STEP_MINUTES) {
    const startAt = new Date(midnight + minute * MINUTE_MS);
    const endAt = new Date(startAt.getTime() + durationMinutes * MINUTE_MS);
    if (ranges.some((range) => range.startAt <= startAt && endAt <= range.endAt)) {
      slots.push({ startAt, endAt });
    }
  }
  return slots;
}
