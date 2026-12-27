import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { SearchText } from '../../common/pagination/filters.js';
import { PageInfo, PageQuery } from '../../common/pagination/pagination.js';
import { IsDay, IsInstant } from '../../common/validation/field.decorators.js';
import { PITCH_TYPES } from '../venues/pitches.dto.js';
import { MAX_PRICE, PriceRuleDto } from '../venues/prices.dto.js';
import { DURATIONS, LocationDto, OpeningHoursDto } from '../venues/venues.dto.js';

const VENUE_SORTS = ['distance', 'name', 'price'] as const;
const PRICE_FILTER =
  'VND per hour. With a time: the average price of that match. Without: any price of the venue';

export class SearchVenuesQuery extends PageQuery {
  @ApiPropertyOptional({
    enum: VENUE_SORTS,
    description:
      '`price` is the lowest price per hour. `distance` needs `lat` and `lng`, and is then the default; otherwise the default is `name`.',
  })
  @IsOptional()
  @IsIn(VENUE_SORTS)
  sortBy?: (typeof VENUE_SORTS)[number];

  @SearchText('Venue name or address')
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  provinceId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  areaId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  wardId?: string;

  @ApiPropertyOptional({ enum: PITCH_TYPES })
  @IsOptional()
  @Type(() => Number)
  @IsIn(PITCH_TYPES)
  pitchType?: number;

  @ApiPropertyOptional({ description: PRICE_FILTER })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE)
  minPrice?: number;

  @ApiPropertyOptional({ description: PRICE_FILTER })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MAX_PRICE)
  maxPrice?: number;

  /** Needed together with `duration`. The result then says whether each venue is free. */
  @ValidateIf(({ startAt, duration }: SearchVenuesQuery) => isGiven(startAt) || isGiven(duration))
  @IsInstant({ required: false })
  startAt?: Date;

  @ApiPropertyOptional({ enum: DURATIONS, description: 'Minutes' })
  @ValidateIf(({ startAt, duration }: SearchVenuesQuery) => isGiven(startAt) || isGiven(duration))
  @Type(() => Number)
  @IsIn(DURATIONS)
  duration?: number;

  @ApiPropertyOptional({ default: false, description: 'Only with `startAt` and `duration`' })
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  availableOnly = false;

  @ApiPropertyOptional({ description: 'Together with `lng`: gives the distance to each venue' })
  @ValidateIf(({ lat, lng }: SearchVenuesQuery) => isGiven(lat) || isGiven(lng))
  @Type(() => Number)
  @IsNumber()
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional()
  @ValidateIf(({ lat, lng }: SearchVenuesQuery) => isGiven(lat) || isGiven(lng))
  @Type(() => Number)
  @IsNumber()
  @IsLongitude()
  lng?: number;
}

const isGiven = (value: unknown) => value !== undefined;

export class VenueSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ nullable: true, type: LocationDto })
  location!: LocationDto | null;

  @ApiProperty({ nullable: true, type: String })
  coverUrl!: string | null;

  @ApiProperty({ type: [Number] })
  pitchTypes!: number[];

  @ApiProperty({ description: 'Lowest price, VND per hour' })
  minPrice!: number;

  @ApiProperty({ description: 'Highest price, VND per hour' })
  maxPrice!: number;

  @ApiProperty({ nullable: true, type: Number })
  distanceMeters!: number | null;

  @ApiProperty({ nullable: true, type: Boolean, description: 'Null when no time was given' })
  isAvailable!: boolean | null;
}

export class VenueSummaryPage extends PageInfo {
  @ApiProperty({ type: [VenueSummary] })
  items!: VenueSummary[];
}

class PitchCount {
  @ApiProperty({ enum: PITCH_TYPES })
  type!: number;

  @ApiProperty()
  count!: number;
}

export class VenueDetail {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ nullable: true, type: LocationDto })
  location!: LocationDto | null;

  @ApiProperty({ nullable: true, type: String })
  contactPhone!: string | null;

  @ApiProperty({ type: [String] })
  imageUrls!: string[];

  @ApiProperty({ type: [String] })
  amenities!: string[];

  @ApiProperty({ type: [Number] })
  allowedDurations!: number[];

  @ApiProperty({ type: [OpeningHoursDto] })
  hours!: OpeningHoursDto[];

  @ApiProperty({ type: [PitchCount] })
  pitches!: PitchCount[];

  @ApiProperty({ type: [PriceRuleDto] })
  prices!: PriceRuleDto[];

  @ApiProperty({ nullable: true, type: Number })
  depositPercent!: number | null;

  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Free cancellation until this many hours before',
  })
  cancelBeforeHours!: number | null;
}

export class AvailabilityQuery {
  @IsDay()
  date!: string;

  @ApiProperty({ enum: PITCH_TYPES })
  @Type(() => Number)
  @IsIn(PITCH_TYPES)
  pitchType!: number;

  @ApiProperty({ enum: DURATIONS, description: 'Minutes' })
  @Type(() => Number)
  @IsIn(DURATIONS)
  duration!: number;
}

export class SlotResponse {
  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;

  @ApiProperty()
  isAvailable!: boolean;

  @ApiProperty({ nullable: true, type: Number, description: 'Price of the whole match in VND' })
  totalAmount!: number | null;
}
