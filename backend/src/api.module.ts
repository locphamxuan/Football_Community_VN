import { Module } from '@nestjs/common';
import { CoreModule } from './core.module.js';
import { HealthController } from './health/health.controller.js';
import { IntegrationsModule } from './integrations/integrations.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AreasController } from './modules/areas/areas.controller.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [CoreModule, IntegrationsModule, AuditModule, AuthModule, UsersModule, AdminModule],
  controllers: [HealthController, AreasController],
})
export class ApiModule {}
