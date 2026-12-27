import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/prisma-errors.js';
import { OccupanciesService } from '../occupancies/occupancies.service.js';
import type { FullVenue } from './completeness.js';
import type { CreatePitchDto, PitchResponse, UpdatePitchDto } from './pitches.dto.js';
import { pitchUnits } from './schedule.js';
import { bookingsAffected, VenueEditor } from './venue-editor.service.js';

type FullPitch = FullVenue['pitches'][number];

@Injectable()
export class PitchesService {
  constructor(
    private readonly editor: VenueEditor,
    private readonly occupancies: OccupanciesService,
  ) {}

  async list(ownerId: string): Promise<PitchResponse[]> {
    return this.toResponse(await this.editor.load(ownerId));
  }

  create(ownerId: string, dto: CreatePitchDto): Promise<PitchResponse[]> {
    return this.save(ownerId, async (tx, venue) => {
      if (dto.componentIds) this.assertComponents(venue, dto.type, dto.componentIds);
      await tx.pitch.create({
        data: {
          venueId: venue.id,
          name: dto.name,
          type: dto.type,
          isCombined: dto.componentIds !== undefined,
          components: {
            create: dto.componentIds?.map((componentPitchId) => ({ componentPitchId })),
          },
        },
      });
    });
  }

  update(ownerId: string, id: string, dto: UpdatePitchDto): Promise<PitchResponse[]> {
    return this.save(ownerId, async (tx, venue) => {
      const pitch = this.find(venue, id);
      if (dto.status === 'MAINTENANCE') {
        const bookings = await this.occupancies.findUpcomingBookings(tx, pitchUnits(pitch));
        // Pausing a combined pitch does not affect bookings of its components.
        const affected = bookings.filter(({ pitchId }) => !pitch.isCombined || pitchId === id);
        if (affected.length > 0) throw bookingsAffected(affected);
      }
      await tx.pitch.update({ where: { id }, data: { name: dto.name, status: dto.status } });
    });
  }

  remove(ownerId: string, id: string): Promise<PitchResponse[]> {
    return this.save(ownerId, async (tx, venue) => {
      this.find(venue, id);
      const combined = venue.pitches.find(({ components }) =>
        components.some(({ componentPitchId }) => componentPitchId === id),
      );
      if (combined) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'PITCH_IN_COMBINED',
          `Sân này đang thuộc sân ghép ${combined.name}, hãy xóa sân ghép trước`,
        );
      }
      await tx.pitch.delete({ where: { id } });
    });
  }

  private async save(
    ownerId: string,
    change: Parameters<VenueEditor['edit']>[1],
  ): Promise<PitchResponse[]> {
    try {
      return this.toResponse(await this.editor.edit(ownerId, change));
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'PITCH_HAS_BOOKINGS',
          'Sân con đã có lượt đặt nên không xóa được, hãy chuyển sang bảo trì',
        );
      }
      if (!isUniqueViolation(error)) throw error;
      throw new AppException(HttpStatus.CONFLICT, 'PITCH_NAME_TAKEN', 'Tên sân con đã được dùng');
    }
  }

  private find(venue: FullVenue, id: string): FullPitch {
    const pitch = venue.pitches.find((candidate) => candidate.id === id);
    if (!pitch) {
      throw new AppException(HttpStatus.NOT_FOUND, 'PITCH_NOT_FOUND', 'Không tìm thấy sân con');
    }
    return pitch;
  }

  /** Components must be real, smaller pitches of this venue, so each one maps to physical space. */
  private assertComponents(venue: FullVenue, type: number, componentIds: string[]): void {
    const valid =
      componentIds.length >= 2 &&
      componentIds.every((id) => {
        const pitch = this.find(venue, id);
        return !pitch.isCombined && pitch.type < type;
      });
    if (!valid) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_COMPONENTS',
        'Sân ghép cần ít nhất hai sân nhỏ hơn và không phải sân ghép',
      );
    }
  }

  private toResponse(venue: FullVenue): PitchResponse[] {
    return venue.pitches.map(({ id, name, type, status, components }) => ({
      id,
      name,
      type,
      status,
      componentIds: components.map(({ componentPitchId }) => componentPitchId),
    }));
  }
}
