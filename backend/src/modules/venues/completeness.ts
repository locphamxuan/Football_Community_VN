import type { Prisma } from '../../generated/prisma/client.js';
import { findPriceGaps } from './pricing.js';

export const VENUE_PARTS = {
  images: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  hours: true,
  pitches: { orderBy: [{ type: 'asc' }, { name: 'asc' }], include: { components: true } },
  priceRules: { orderBy: [{ pitchType: 'asc' }, { day: 'asc' }, { startMinute: 'asc' }] },
  depositSettings: true,
} as const satisfies Prisma.VenueInclude;

export type FullVenue = Prisma.VenueGetPayload<{ include: typeof VENUE_PARTS }>;

export enum VenueItem {
  BUSINESS_INFO = 'BUSINESS_INFO',
  LOCATION = 'LOCATION',
  IMAGES = 'IMAGES',
  DURATIONS = 'DURATIONS',
  HOURS = 'HOURS',
  PITCHES = 'PITCHES',
  PRICES = 'PRICES',
  DEPOSIT_SETTINGS = 'DEPOSIT_SETTINGS',
}

export function venuePriceGaps(venue: FullVenue) {
  const pitchTypes = [...new Set(venue.pitches.map((pitch) => pitch.type))];
  return findPriceGaps(venue.priceRules, venue.hours, pitchTypes);
}

/** What the owner must still fill in before guests can see the venue. */
export function findMissingItems(venue: FullVenue): VenueItem[] {
  const complete: Record<VenueItem, boolean> = {
    BUSINESS_INFO: venue.businessName !== null && venue.contactPhone !== null,
    LOCATION: venue.wardId !== null && venue.lat !== null,
    IMAGES: venue.images.length > 0,
    DURATIONS: venue.allowedDurations.length > 0,
    HOURS: venue.hours.length > 0,
    PITCHES: venue.pitches.length > 0,
    PRICES: venue.priceRules.length > 0 && venuePriceGaps(venue).length === 0,
    DEPOSIT_SETTINGS: venue.depositSettings !== null,
  };
  return Object.values(VenueItem).filter((item) => !complete[item]);
}
