import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service.js';

const limits = z.object({ min: z.number().int(), max: z.number().int() });

/** Initial values are inserted by migrations. */
const SCHEMAS = {
  deposit_percent_limits: limits,
  cancel_before_hours_limits: limits,
  venue_max_distance_from_maps_m: z.number().positive(),
  booking_min_lead_minutes: z.number().int().min(0),
  booking_max_days_ahead: z.number().int().positive(),
};
type Schemas = typeof SCHEMAS;

/** Business parameters that can change without a deploy. */
@Injectable()
export class SystemConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async get<K extends keyof Schemas>(key: K): Promise<z.infer<Schemas[K]>> {
    const { value } = await this.prisma.systemConfig.findUniqueOrThrow({ where: { key } });
    return SCHEMAS[key].parse(value) as z.infer<Schemas[K]>;
  }
}
