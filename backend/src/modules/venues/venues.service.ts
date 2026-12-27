import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import type { Image } from '../../common/files/image-upload.js';
import { parseClock, parseEndClock } from '../../common/time/clock.js';
import { isForeignKeyViolation } from '../../database/prisma-errors.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { type GeoPoint, MapsClient } from '../../integrations/maps/maps.client.js';
import { FileStorage } from '../../integrations/storage/file.storage.js';
import { OccupanciesService } from '../occupancies/occupancies.service.js';
import { SystemConfigService } from '../system-config/system-config.service.js';
import { findMissingItems, type FullVenue } from './completeness.js';
import { distanceMeters } from './distance.js';
import { findHoursOverlap } from './pricing.js';
import { isOpen } from './schedule.js';
import { VenueEditor, bookingsAffected } from './venue-editor.service.js';
import { toHoursDto, toLocation } from './venue-views.js';
import type { OpeningHoursDto, OwnerVenueResponse, UpdateVenueDto } from './venues.dto.js';

const MAX_IMAGES = 10;

@Injectable()
export class VenuesService {
  constructor(
    private readonly editor: VenueEditor,
    private readonly maps: MapsClient,
    private readonly storage: FileStorage,
    private readonly config: SystemConfigService,
    private readonly occupancies: OccupanciesService,
  ) {}

  /** Called when an admin approves the owner. The place was verified by phone (AD-01). */
  async createForOwner(
    tx: Prisma.TransactionClient,
    data: { ownerId: string; name: string; address: string; googlePlaceId: string },
  ): Promise<void> {
    await tx.venue.create({ data });
  }

  /**
   * Hides the venue of a deleted owner and erases personal data. Fails while matches are still
   * to be played (TK-05).
   */
  async retire(tx: Prisma.TransactionClient, ownerId: string): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM venues WHERE owner_id = ${ownerId}::uuid FOR UPDATE`;
    const pitches = await tx.pitch.findMany({ where: { venue: { ownerId } } });
    const bookings = await this.occupancies.findUpcomingBookings(
      tx,
      pitches.map(({ id }) => id),
    );
    if (bookings.length > 0) throw bookingsAffected(bookings);
    await tx.venueDepositSettings.deleteMany({ where: { venue: { ownerId } } });
    await tx.venue.updateMany({
      where: { ownerId },
      data: { isVisible: false, businessName: null, contactPhone: null },
    });
  }

  async get(ownerId: string): Promise<OwnerVenueResponse> {
    return this.toResponse(await this.editor.load(ownerId));
  }

  async update(ownerId: string, dto: UpdateVenueDto): Promise<OwnerVenueResponse> {
    if (dto.location) await this.assertNearVerifiedPlace(ownerId, dto.location);
    try {
      return this.toResponse(
        await this.editor.edit(ownerId, (tx) =>
          tx.venue.update({
            where: { ownerId },
            data: {
              businessName: dto.businessName,
              contactPhone: dto.contactPhone,
              name: dto.name,
              address: dto.address,
              wardId: dto.wardId,
              lat: dto.location?.lat,
              lng: dto.location?.lng,
              amenities: dto.amenities,
              allowedDurations: dto.allowedDurations?.toSorted((a, b) => a - b),
            },
          }),
        ),
      );
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;
      throw new AppException(HttpStatus.BAD_REQUEST, 'WARD_NOT_FOUND', 'Phường, xã không tồn tại');
    }
  }

  async replaceHours(ownerId: string, entries: OpeningHoursDto[]): Promise<OwnerVenueResponse> {
    const hours = entries.map(({ weekday, openTime, closeTime }) => {
      const openMinute = parseClock(openTime);
      return { weekday, openMinute, closeMinute: parseEndClock(closeTime, openMinute) };
    });
    const overlap = findHoursOverlap(hours);
    if (overlap) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'HOURS_OVERLAP',
        'Giờ mở cửa bị trùng với ca qua đêm của ngày trước',
        { weekday: overlap },
      );
    }
    const venue = await this.editor.edit(ownerId, async (tx, { id: venueId, pitches }) => {
      const bookings = await this.occupancies.findUpcomingBookings(
        tx,
        pitches.map(({ id }) => id),
      );
      const affected = bookings.filter((booking) => !isOpen(hours, booking));
      if (affected.length > 0) throw bookingsAffected(affected);
      await tx.venueHours.deleteMany({ where: { venueId } });
      await tx.venueHours.createMany({ data: hours.map((entry) => ({ ...entry, venueId })) });
    });
    return this.toResponse(venue);
  }

  async setVisibility(ownerId: string, isVisible: boolean): Promise<OwnerVenueResponse> {
    return this.toResponse(
      await this.editor.edit(ownerId, (tx) =>
        tx.venue.update({ where: { ownerId }, data: { isVisible } }),
      ),
    );
  }

  async addImage(ownerId: string, image: Image): Promise<OwnerVenueResponse> {
    const storageKey = await this.storage.save('venues', image.content, image.extension);
    try {
      return this.toResponse(
        await this.editor.edit(ownerId, async (tx, venue) => {
          if (venue.images.length >= MAX_IMAGES) {
            throw new AppException(
              HttpStatus.CONFLICT,
              'TOO_MANY_IMAGES',
              `Mỗi cụm sân có tối đa ${String(MAX_IMAGES)} ảnh`,
            );
          }
          await tx.venueImage.create({ data: { venueId: venue.id, storageKey } });
        }),
      );
    } catch (error) {
      await this.storage.delete(storageKey);
      throw error;
    }
  }

  async removeImage(ownerId: string, imageId: string): Promise<OwnerVenueResponse> {
    let storageKey = '';
    const venue = await this.editor.edit(ownerId, async (tx, { images }) => {
      const image = images.find(({ id }) => id === imageId);
      if (!image) {
        throw new AppException(HttpStatus.NOT_FOUND, 'IMAGE_NOT_FOUND', 'Không tìm thấy ảnh');
      }
      storageKey = image.storageKey;
      await tx.venueImage.delete({ where: { id: imageId } });
    });
    await this.storage.delete(storageKey);
    return this.toResponse(venue);
  }

  /** Keeps the venue at the place the admin verified (CS-02). Google's location is not stored. */
  private async assertNearVerifiedPlace(ownerId: string, location: GeoPoint): Promise<void> {
    const { googlePlaceId } = await this.editor.load(ownerId);
    const place = await this.maps.getPlace(googlePlaceId);
    const maxMeters = await this.config.get('venue_max_distance_from_maps_m');
    if (place.location && distanceMeters(place.location, location) > maxMeters) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'LOCATION_TOO_FAR',
        'Vị trí ghim cách quá xa địa điểm đã xác minh trên Google Maps',
        { maxMeters },
      );
    }
  }

  private toResponse(venue: FullVenue): OwnerVenueResponse {
    return {
      id: venue.id,
      businessName: venue.businessName,
      contactPhone: venue.contactPhone,
      name: venue.name,
      address: venue.address,
      wardId: venue.wardId,
      location: toLocation(venue),
      amenities: venue.amenities,
      allowedDurations: venue.allowedDurations,
      images: venue.images.map(({ id, storageKey }) => ({
        id,
        url: this.storage.publicUrl(storageKey),
      })),
      hours: toHoursDto(venue.hours),
      isVisible: venue.isVisible,
      missing: findMissingItems(venue),
    };
  }
}
