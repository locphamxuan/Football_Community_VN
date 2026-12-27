import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { IsString, Length, validateOrReject } from 'class-validator';
import { ApiModule } from './api.module.js';
import { IsPhone } from './common/validation/field.decorators.js';
import { UsersService } from './modules/users/users.service.js';

class AdminInput {
  @IsPhone()
  phone!: string;

  @IsString()
  @Length(12, 128)
  password!: string;
}

const input = plainToInstance(AdminInput, {
  phone: process.env.ADMIN_PHONE,
  password: process.env.ADMIN_PASSWORD,
});
await validateOrReject(input, { validationError: { target: false, value: false } });

const app = await NestFactory.createApplicationContext(ApiModule, { logger: ['error'] });
try {
  await app.get(UsersService).createAdmin(input.phone, input.password);
  console.log('Admin account created');
} finally {
  await app.close();
}
