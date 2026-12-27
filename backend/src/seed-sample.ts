import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ApiModule } from './api.module.js';
import { loadSampleData } from './sample-data.js';

// The sample passwords are public, so these accounts must never reach real users.
if (process.env.NODE_ENV !== 'development') {
  throw new Error('Sample data is only for NODE_ENV=development');
}

const app = await NestFactory.createApplicationContext(ApiModule, { logger: ['error'] });
try {
  await loadSampleData(app);
  console.log('Sample data is ready');
} finally {
  await app.close();
}
