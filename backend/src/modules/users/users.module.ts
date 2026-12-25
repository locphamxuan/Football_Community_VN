import { Module } from '@nestjs/common';
import { MeController } from './me.controller.js';
import { OwnerRequestsService } from './owner-requests.service.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [MeController],
  providers: [UsersService, OwnerRequestsService],
  exports: [UsersService, OwnerRequestsService],
})
export class UsersModule {}
