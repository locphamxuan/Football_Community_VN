import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';

/** HTTP setup shared by the real server and the integration tests. */
export function setupApi(app: INestApplication): void {
  const env = app.get<Env>(ENV);

  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.enableCors({ origin: env.FRONTEND_URL, credentials: true });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  const document = new DocumentBuilder()
    .setTitle('Football Community VN API')
    .setVersion('1')
    .addServer(env.APP_PUBLIC_URL)
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document));
}
