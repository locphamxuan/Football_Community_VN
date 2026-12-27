import type { ServerResponse } from 'node:http';
import path from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/errors/all-exceptions.filter.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';
import { ENV } from './config/config.module.js';
import type { Env } from './config/env.js';
import { LOCAL_FILES_PATH } from './integrations/storage/local-file.storage.js';

/** HTTP setup shared by the real server and the integration tests. */
export function setupApi(app: NestExpressApplication): void {
  const env = app.get<Env>(ENV);

  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.useStaticAssets(path.resolve(env.UPLOAD_DIR), {
    prefix: LOCAL_FILES_PATH,
    index: false,
    setHeaders: (res: ServerResponse) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.enableCors({ origin: env.FRONTEND_URL, credentials: true });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  const document = new DocumentBuilder()
    .setTitle('Football Community VN API')
    .setVersion('1')
    .setDescription(
      'Lỗi luôn có dạng { code, message, details }. API có ổ khóa cần access token: đăng nhập rồi bấm Authorize để dán vào.',
    )
    .addServer(env.APP_PUBLIC_URL)
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document), {
    // Keeps the pasted access token after a page reload.
    swaggerOptions: { persistAuthorization: true },
  });
}
