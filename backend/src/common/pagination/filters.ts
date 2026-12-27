import { applyDecorators, HttpStatus } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMinSize, ArrayUnique, IsEnum, IsOptional } from 'class-validator';
import { AppException } from '../errors/app.exception.js';
import { DAY_MINUTES, MINUTE_MS, startOfDay } from '../time/clock.js';
import { IsDay, IsTrimmedText } from '../validation/field.decorators.js';

/** Free text typed into a search box. */
export const SearchText = (description: string): PropertyDecorator =>
  applyDecorators(ApiPropertyOptional({ description }), IsOptional(), IsTrimmedText(1, 100));

/** One or more values: `?status=A&status=B` or `?status=A,B`. */
export const AnyOf = (values: Record<string, string>): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ enum: Object.values(values), isArray: true }),
    IsOptional(),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.split(',') : value,
    ),
    ArrayMinSize(1),
    ArrayUnique(),
    IsEnum(values, { each: true }),
  );

export const OptionalDay = (description: string): PropertyDecorator =>
  applyDecorators(ApiPropertyOptional({ format: 'date', description }), IsOptional(), IsDay());

/** Text as LIKE sees it: `%` and `_` lose their special meaning. */
export const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

export const containsText = (text: string) =>
  ({ contains: escapeLike(text), mode: 'insensitive' }) as const;

/** Phones are stored as +84..., but people type 0901 234 567. Null when the text is no phone. */
export function containsPhone(text: string): { contains: string } | null {
  const digits = text.replace(/[\s.-]/g, '').replace(/^(\+84|0)/, '');
  return /^\d{3,}$/.test(digits) ? { contains: digits } : null;
}

/** Whole days in Vietnam; `to` is included. */
export function inDays(from?: string, to?: string): { gte?: Date; lt?: Date } {
  if (from && to && from > to) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'INVALID_TIME',
      'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc',
    );
  }
  return {
    gte: from ? startOfDay(from) : undefined,
    lt: to ? new Date(startOfDay(to).getTime() + DAY_MINUTES * MINUTE_MS) : undefined,
  };
}
