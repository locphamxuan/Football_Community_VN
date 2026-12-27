import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AdminOwnerRequestsController } from './admin-owner-requests.controller.js';

@Module({ imports: [UsersModule], controllers: [AdminOwnerRequestsController] })
export class AdminModule {}
