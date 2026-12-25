import { Body, Controller, Get, HttpStatus, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsInt, IsString, ValidateNested } from 'class-validator';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Public } from '../../src/common/auth/auth.decorators.js';
import { AppException } from '../../src/common/errors/app.exception.js';
import { createApp } from './create-app.js';

class ItemDto {
  @IsInt()
  price!: number;
}

class SampleDto {
  @IsString()
  name!: string;

  @ValidateNested()
  @Type(() => ItemDto)
  item!: ItemDto;
}

@Public()
@Controller('sample')
class SampleController {
  @Post()
  create(@Body() dto: SampleDto): SampleDto {
    return dto;
  }

  @Get('business-error')
  businessError(): never {
    throw new AppException(HttpStatus.CONFLICT, 'SLOT_UNAVAILABLE', 'Khung giờ đã có người đặt', {
      suggestions: [],
    });
  }

  @Get('crash')
  crash(): never {
    throw new Error('secret internals');
  }
}

describe('error format', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp([SampleController]);
  });
  afterAll(async () => {
    await app.close();
  });

  it('returns business errors unchanged', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/sample/business-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      code: 'SLOT_UNAVAILABLE',
      message: 'Khung giờ đã có người đặt',
      details: { suggestions: [] },
    });
  });

  it('hides the cause of unexpected errors', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/sample/crash');
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ code: 'INTERNAL_ERROR', details: null });
    expect(res.text).not.toContain('secret internals');
  });

  it('lists every invalid field, including nested and unknown ones', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/sample')
      .send({ name: 1, item: { price: 1.5 }, extra: true });
    expect(res.status).toBe(400);
    const body = res.body as { code: string; details: { field: string }[] };
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.details.map((d) => d.field).sort()).toEqual(['extra', 'item.price', 'name']);
  });

  it('accepts a valid body', async () => {
    const payload = { name: 'Sân A', item: { price: 300_000 } };
    const res = await request(app.getHttpServer()).post('/api/v1/sample').send(payload);
    expect(res.status).toBe(201);
    expect(res.body).toEqual(payload);
  });

  it('formats unknown routes and malformed JSON', async () => {
    const missing = await request(app.getHttpServer()).get('/api/v1/nope');
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ code: 'NOT_FOUND', details: null });

    const malformed = await request(app.getHttpServer())
      .post('/api/v1/sample')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toMatchObject({ code: 'BAD_REQUEST', details: null });
  });
});
