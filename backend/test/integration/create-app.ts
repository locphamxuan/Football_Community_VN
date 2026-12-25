import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ApiModule } from '../../src/api.module.js';
import { setupApi } from '../../src/api.setup.js';

/** Starts the API with the production HTTP setup, plus any test-only controllers. */
export async function createApp(controllers: Type[] = []): Promise<NestExpressApplication> {
  const module = await Test.createTestingModule({ imports: [ApiModule], controllers }).compile();
  const app = module.createNestApplication<NestExpressApplication>({ logger: false });
  setupApi(app);
  await app.init();
  return app;
}
