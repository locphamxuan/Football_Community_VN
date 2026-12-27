import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsDivisibleBy,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsClock } from '../../common/validation/field.decorators.js';
import { DayType } from '../../generated/prisma/enums.js';
import { PITCH_TYPES } from './pitches.dto.js';

const PRICE_STEP = 1_000;
export const MAX_PRICE = 100_000_000;

class PriceWindowDto {
  @ApiProperty({ enum: PITCH_TYPES })
  @IsIn(PITCH_TYPES)
  pitchType!: number;

  @ApiProperty({ enum: DayType, description: 'HOLIDAY is optional and replaces the weekday price' })
  @IsEnum(DayType)
  day!: DayType;

  @IsClock()
  startTime!: string;

  /** 00:00 means midnight at the end of the day. */
  @IsClock()
  endTime!: string;
}

export class PriceRuleDto extends PriceWindowDto {
  @ApiProperty({ example: 300_000, description: 'VND per hour' })
  @IsInt()
  @IsDivisibleBy(PRICE_STEP)
  @Min(PRICE_STEP)
  @Max(MAX_PRICE)
  pricePerHour!: number;
}

export class ReplacePricesDto {
  @ApiProperty({ type: [PriceRuleDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => PriceRuleDto)
  rules!: PriceRuleDto[];
}

class HolidayResponse {
  @ApiProperty({ format: 'date' })
  date!: string;

  @ApiProperty()
  name!: string;
}

export class PricesResponse {
  @ApiProperty({ type: [PriceRuleDto] })
  rules!: PriceRuleDto[];

  @ApiProperty({ type: [PriceWindowDto], description: 'Opening times without a price' })
  gaps!: PriceWindowDto[];

  @ApiProperty({ type: [HolidayResponse], description: 'Upcoming public holidays' })
  holidays!: HolidayResponse[];
}
