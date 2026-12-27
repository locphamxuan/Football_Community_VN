import { Module } from '@nestjs/common';
import { EncryptionService } from '../../common/crypto/encryption.service.js';
import { OccupanciesModule } from '../occupancies/occupancies.module.js';
import { DepositSettingsService } from './deposit-settings.service.js';
import { OwnerVenueController } from './owner-venue.controller.js';
import { PitchesService } from './pitches.service.js';
import { PricesService } from './prices.service.js';
import { VenueEditor } from './venue-editor.service.js';
import { VenueReader } from './venue-reader.service.js';
import { VenuesService } from './venues.service.js';

@Module({
  imports: [OccupanciesModule],
  controllers: [OwnerVenueController],
  providers: [
    EncryptionService,
    VenueEditor,
    VenueReader,
    VenuesService,
    PitchesService,
    PricesService,
    DepositSettingsService,
  ],
  exports: [VenuesService, VenueEditor, VenueReader],
})
export class VenuesModule {}
