import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiModule } from './api.module.js';
import { setupApi } from './api.setup.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create(ApiModule, { logger: new ConsoleLogger({ json: true }) });
setupApi(app);
await app.listen(app.get<Env>(ENV).PORT);
