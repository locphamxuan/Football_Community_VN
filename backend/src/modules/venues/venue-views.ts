import { formatClock, WEEKDAYS, type Weekday } from '../../common/time/clock.js';
import type { GeoPoint } from '../../integrations/maps/maps.client.js';
import type { PriceRuleDto } from './prices.dto.js';
import type { OpeningHours, PriceWindow, TimeWindow } from './pricing.js';
import type { OpeningHoursDto } from './venues.dto.js';

export const toLocation = ({
  lat,
  lng,
}: {
  lat: number | null;
  lng: number | null;
}): GeoPoint | null => (lat !== null && lng !== null ? { lat, lng } : null);

export const toHoursDto = (hours: OpeningHours[]): OpeningHoursDto[] =>
  hours
    .map(({ weekday, openMinute, closeMinute }) => ({
      weekday: weekday as Weekday,
      openTime: formatClock(openMinute),
      closeTime: formatClock(closeMinute),
    }))
    .sort((a, b) => WEEKDAYS.indexOf(a.weekday) - WEEKDAYS.indexOf(b.weekday));

export const toWindowDto = ({ pitchType, day, startMinute, endMinute }: TimeWindow) => ({
  pitchType,
  day,
  startTime: formatClock(startMinute),
  endTime: formatClock(endMinute),
});

export const toPriceDto = (rule: PriceWindow): PriceRuleDto => ({
  ...toWindowDto(rule),
  pricePerHour: rule.pricePerHour,
});
