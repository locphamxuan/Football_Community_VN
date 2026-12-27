import { Module } from '@nestjs/common';
import { VenuesModule } from '../venues/venues.module.js';
import { MeController } from './me.controller.js';
import { OwnerRequestsService } from './owner-requests.service.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [VenuesModule],
  controllers: [MeController],
  providers: [UsersService, OwnerRequestsService],
  exports: [UsersService, OwnerRequestsService],
})
export class UsersModule {}
