import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateOrReject } from 'class-validator';
import { ApiModule } from './api.module.js';
import { LoginDto } from './modules/auth/auth.dto.js';
import { UsersService } from './modules/users/users.service.js';

const MIN_ADMIN_PASSWORD = 12;

const input = plainToInstance(LoginDto, {
  phone: process.env.ADMIN_PHONE,
  password: process.env.ADMIN_PASSWORD,
});
await validateOrReject(input, { validationError: { target: false, value: false } });
if (input.password.length < MIN_ADMIN_PASSWORD) {
  throw new Error(`ADMIN_PASSWORD must have at least ${String(MIN_ADMIN_PASSWORD)} characters`);
}

const app = await NestFactory.createApplicationContext(ApiModule, { logger: ['error'] });
try {
  await app.get(UsersService).createAdmin(input.phone, input.password);
  console.log('Admin account created');
} finally {
  await app.close();
}
