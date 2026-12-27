import { Module } from '@nestjs/common';
import { OccupanciesModule } from '../occupancies/occupancies.module.js';
import { VenuesModule } from '../venues/venues.module.js';
import { SearchService } from './search.service.js';
import { VenuesController } from './venues.controller.js';

@Module({
  imports: [OccupanciesModule, VenuesModule],
  controllers: [VenuesController],
  providers: [SearchService],
})
export class SearchModule {}
