import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CoreModule } from './core.module.js';

// Background jobs register here from step 5 on. The Redis connection keeps the process alive.
const app = await NestFactory.createApplicationContext(CoreModule, {
  logger: new ConsoleLogger({ json: true }),
});
app.enableShutdownHooks();
