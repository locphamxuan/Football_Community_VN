import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { RedisModule } from './redis/redis.module.js';

/** Infrastructure shared by the api and worker processes. */
@Module({ imports: [ConfigModule, DatabaseModule, RedisModule] })
export class CoreModule {}
