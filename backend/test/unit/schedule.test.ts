import { describe, expect, it } from 'vitest';
import { DayType } from '../../src/generated/prisma/enums.js';
import { isOpen, listSlots } from '../../src/modules/venues/schedule.js';

const hours = (weekday: DayType, open: number, close: number) => ({
  weekday,
  openMinute: open * 60,
  closeMinute: close * 60,
});
const range = (start: string, end: string) => ({
  startAt: new Date(`${start}+07:00`),
  endAt: new Date(`${end}+07:00`),
});

// 2027-03-01 is a Monday.
describe('opening hours (QT-03)', () => {
  const overnight = [hours('MONDAY', 18, 26)];

  it('allows a match across midnight when the venue stays open', () => {
    expect(isOpen(overnight, range('2027-03-01T23:30', '2027-03-02T00:30'))).toBe(true);
    expect(isOpen(overnight, range('2027-03-02T01:00', '2027-03-02T02:00'))).toBe(true);
    expect(isOpen(overnight, range('2027-03-02T01:30', '2027-03-02T02:30'))).toBe(false);
    expect(isOpen(overnight, range('2027-03-01T17:30', '2027-03-01T18:30'))).toBe(false);
  });

  it('joins shifts that meet, so a 24-hour venue has no break', () => {
    const allDay = [hours('MONDAY', 6, 30), hours('TUESDAY', 6, 30)];
    expect(isOpen(allDay, range('2027-03-02T05:30', '2027-03-02T06:30'))).toBe(true);
  });

  it('lists starts of the calendar day, including the previous night shift', () => {
    const starts = (date: string) =>
      listSlots(overnight, date, 60).map(({ startAt }) => startAt.toISOString());
    expect(starts('2027-03-02')).toEqual([
      '2027-03-01T17:00:00.000Z',
      '2027-03-01T17:30:00.000Z',
      '2027-03-01T18:00:00.000Z',
    ]);
    expect(starts('2027-03-01')).toHaveLength(12);
    expect(starts('2027-03-03')).toEqual([]);
  });
});
