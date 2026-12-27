import { HttpStatus, Injectable } from '@nestjs/common';
import { EncryptionService } from '../../common/crypto/encryption.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { VenueDepositSettings } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { SystemConfigService } from '../system-config/system-config.service.js';
import type { DepositSettingsResponse, SaveDepositSettingsDto } from './deposit-settings.dto.js';
import { VenueEditor } from './venue-editor.service.js';

@Injectable()
export class DepositSettingsService {
  constructor(
    private readonly editor: VenueEditor,
    private readonly encryption: EncryptionService,
    private readonly config: SystemConfigService,
    private readonly audit: AuditService,
  ) {}

  async get(ownerId: string): Promise<DepositSettingsResponse> {
    const { depositSettings } = await this.editor.load(ownerId);
    return this.toResponse(depositSettings);
  }

  /** Applies to new bookings only; existing ones keep the terms copied when they were made. */
  async save(ownerId: string, dto: SaveDepositSettingsDto): Promise<DepositSettingsResponse> {
    await this.assertInLimits(dto);
    const values = {
      depositPercent: dto.depositPercent,
      cancelBeforeHours: dto.cancelBeforeHours,
      bankBin: dto.bankBin,
      bankAccountNumber: this.encryption.encrypt(dto.bankAccountNumber),
      bankAccountName: dto.bankAccountName,
    };
    const { depositSettings } = await this.editor.edit(ownerId, async (tx, venue) => {
      const saved = await tx.venueDepositSettings.upsert({
        where: { venueId: venue.id },
        create: { ...values, venueId: venue.id },
        update: values,
      });
      await this.audit.record(tx, {
        actorId: ownerId,
        action: 'venue.deposit_settings.save',
        entity: 'venue',
        entityId: venue.id,
        before: venue.depositSettings ? this.toMasked(venue.depositSettings) : undefined,
        after: this.toMasked(saved),
      });
    });
    return this.toResponse(depositSettings);
  }

  private async assertInLimits(dto: SaveDepositSettingsDto): Promise<void> {
    const { depositPercentLimits, cancelBeforeHoursLimits } = await this.limits();
    const checks = [
      { field: 'depositPercent', value: dto.depositPercent, ...depositPercentLimits },
      { field: 'cancelBeforeHours', value: dto.cancelBeforeHours, ...cancelBeforeHoursLimits },
    ];
    const invalid = checks.filter(({ value, min, max }) => value < min || value > max);
    if (invalid.length > 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'DEPOSIT_SETTINGS_OUT_OF_RANGE',
        'Mức cọc hoặc mốc hủy nằm ngoài giới hạn cho phép',
        invalid.map(({ field, min, max }) => ({ field, min, max })),
      );
    }
  }

  private async limits() {
    const [depositPercentLimits, cancelBeforeHoursLimits] = await Promise.all([
      this.config.get('deposit_percent_limits'),
      this.config.get('cancel_before_hours_limits'),
    ]);
    return { depositPercentLimits, cancelBeforeHoursLimits };
  }

  private async toResponse(
    settings: VenueDepositSettings | null,
  ): Promise<DepositSettingsResponse> {
    return { settings: settings && this.toMasked(settings), ...(await this.limits()) };
  }

  /** The full account number never leaves the server. */
  private toMasked(settings: VenueDepositSettings) {
    return {
      depositPercent: settings.depositPercent,
      cancelBeforeHours: settings.cancelBeforeHours,
      bankBin: settings.bankBin,
      bankAccountLast4: this.encryption.decrypt(settings.bankAccountNumber).slice(-4),
      bankAccountName: settings.bankAccountName,
    };
  }
}
