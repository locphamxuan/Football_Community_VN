import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDate,
  IsISO8601,
  isISO8601,
  IsString,
  Length,
  Matches,
  NotContains,
  ValidateIf,
  type ValidationOptions,
} from 'class-validator';

/** Optional field that cannot be cleared: it may be left out, but null is rejected. */
export const NotNullWhenPresent = (): PropertyDecorator =>
  ValidateIf((_, value) => value !== undefined);

/** Accepts 0..., 84... or +84... and converts to +84... */
const PhoneNumber = (pattern: RegExp, example: string): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ example }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.replace(/[\s.-]/g, '').replace(/^(0|84)/, '+84') : value,
    ),
    Matches(pattern),
  );

/** Vietnamese mobile number, which can receive an OTP. */
export const IsPhone = () => PhoneNumber(/^\+84[35789]\d{8}$/, '0901234567');

/** Vietnamese mobile or landline number. */
export const IsContactPhone = () => PhoneNumber(/^\+84[2-9]\d{8,9}$/, '02838123456');

/** Time of day on a 30-minute step (QT-04). */
export const IsClock = (): PropertyDecorator =>
  applyDecorators(ApiProperty({ example: '18:30' }), Matches(/^([01]\d|2[0-3]):[03]0$/));

/** Calendar day in Vietnam. */
export const IsDay = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ example: '2027-01-31', format: 'date' }),
    Matches(/^\d{4}-\d{2}-\d{2}$/),
    IsISO8601({ strict: true }),
  );

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:[03]0(:00(\.000)?)?(Z|[+-]\d{2}:[03]0)$/;

/** `new Date` alone would turn 30 February into 2 March. */
const isInstant = (value: string) => INSTANT.test(value) && isISO8601(value, { strict: true });

/** ISO 8601 time with a time zone, on a 30-minute step (QT-04). */
export const IsInstant = ({ required = true } = {}): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ example: '2027-01-31T18:30:00+07:00', required }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' && isInstant(value) ? new Date(value) : value,
    ),
    IsDate(),
  );

/** Postgres cannot store the NUL character in text. */
export const HasNoNul = (options?: ValidationOptions) => NotContains('\0', options);

/** Text that is trimmed before its length is checked. */
export function IsTrimmedText(min: number, max: number): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ minLength: min, maxLength: max }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString(),
    HasNoNul(),
    Length(min, max),
  );
}
