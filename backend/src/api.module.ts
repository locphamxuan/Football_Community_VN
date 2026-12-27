import { Module } from '@nestjs/common';
import { CoreModule } from './core.module.js';
import { HealthController } from './health/health.controller.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AreasController } from './modules/areas/areas.controller.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { SystemConfigModule } from './modules/system-config/system-config.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { VenuesModule } from './modules/venues/venues.module.js';

@Module({
  imports: [
    CoreModule,
    IntegrationsModule,
    AuditModule,
    SystemConfigModule,
    AuthModule,
    UsersModule,
    AdminModule,
    VenuesModule,
    SearchModule,
    BookingsModule,
  ],
  controllers: [HealthController, AreasController],
})
export class ApiModule {}
