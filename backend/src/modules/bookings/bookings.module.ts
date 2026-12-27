import { Module } from '@nestjs/common';
import { OccupanciesModule } from '../occupancies/occupancies.module.js';
import { VenuesModule } from '../venues/venues.module.js';
import { BookingsService } from './bookings.service.js';
import { OwnerScheduleController } from './owner-schedule.controller.js';

@Module({
  imports: [OccupanciesModule, VenuesModule],
  controllers: [OwnerScheduleController],
  providers: [BookingsService],
})
export class BookingsModule {}
