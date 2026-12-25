import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

/** Vietnamese mobile number. Accepts 0..., 84... or +84... and converts to +84... */
export function IsPhone(): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ example: '0901234567' }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.replace(/[\s.-]/g, '').replace(/^(0|84)/, '+84') : value,
    ),
    Matches(/^\+84[35789]\d{8}$/),
  );
}

/** Text that is trimmed before its length is checked. */
export function IsTrimmedText(min: number, max: number): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ minLength: min, maxLength: max }),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    IsString(),
    Length(min, max),
  );
}
