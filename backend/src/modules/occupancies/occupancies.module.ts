import { Module } from '@nestjs/common';
import { OccupanciesService } from './occupancies.service.js';

@Module({ providers: [OccupanciesService], exports: [OccupanciesService] })
export class OccupanciesModule {}
