import { Module } from '@nestjs/common';
import { EncryptionService } from '../../common/crypto/encryption.service.js';
import { DepositSettingsService } from './deposit-settings.service.js';
import { OwnerVenueController } from './owner-venue.controller.js';
import { PitchesService } from './pitches.service.js';
import { PricesService } from './prices.service.js';
import { VenueEditor } from './venue-editor.service.js';
import { VenuesService } from './venues.service.js';

@Module({
  controllers: [OwnerVenueController],
  providers: [
    EncryptionService,
    VenueEditor,
    VenuesService,
    PitchesService,
    PricesService,
    DepositSettingsService,
  ],
  exports: [VenuesService],
})
export class VenuesModule {}
