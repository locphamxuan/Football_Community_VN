import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsString,
  IsUUID,
  Length,
  ValidateNested,
} from 'class-validator';
import { WEEKDAYS, type Weekday } from '../../common/time/clock.js';
import {
  HasNoNul,
  IsClock,
  IsContactPhone,
  IsTrimmedText,
  NotNullWhenPresent,
} from '../../common/validation/field.decorators.js';
import { VenueItem } from './completeness.js';

export const DURATIONS = [60, 90, 120];

export class LocationDto {
  @ApiProperty({ example: 10.7769 })
  @IsNumber()
  @IsLatitude()
  lat!: number;

  @ApiProperty({ example: 106.7009 })
  @IsNumber()
  @IsLongitude()
  lng!: number;
}

export class UpdateVenueDto {
  @NotNullWhenPresent()
  @IsTrimmedText(2, 100)
  businessName?: string;

  @NotNullWhenPresent()
  @IsContactPhone()
  contactPhone?: string;

  @NotNullWhenPresent()
  @IsTrimmedText(2, 100)
  name?: string;

  @NotNullWhenPresent()
  @IsTrimmedText(5, 200)
  address?: string;

  @ApiProperty({ required: false, format: 'uuid' })
  @NotNullWhenPresent()
  @IsUUID()
  wardId?: string;

  @ApiProperty({ required: false, description: 'Pinned by the owner on the map' })
  @NotNullWhenPresent()
  @ValidateNested()
  @Type(() => LocationDto)
  location?: LocationDto;

  @ApiProperty({ required: false, type: [String], example: ['Gửi xe miễn phí', 'Wifi'] })
  @NotNullWhenPresent()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsString({ each: true })
  @HasNoNul({ each: true })
  @Length(1, 50, { each: true })
  amenities?: string[];

  @ApiProperty({ required: false, type: [Number], enum: DURATIONS, isArray: true })
  @NotNullWhenPresent()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(DURATIONS, { each: true })
  allowedDurations?: number[];
}

export class OpeningHoursDto {
  @ApiProperty({ enum: WEEKDAYS })
  @IsIn(WEEKDAYS)
  weekday!: Weekday;

  @IsClock()
  openTime!: string;

  /** At or before the opening time means the next day. Equal times mean open for 24 hours. */
  @IsClock()
  closeTime!: string;
}

export class ReplaceHoursDto {
  @ApiProperty({ type: [OpeningHoursDto], description: 'Days left out are closed' })
  @IsArray()
  @ArrayMaxSize(WEEKDAYS.length)
  @ArrayUnique((entry: OpeningHoursDto) => entry.weekday)
  @ValidateNested({ each: true })
  @Type(() => OpeningHoursDto)
  hours!: OpeningHoursDto[];
}

export class SetVisibilityDto {
  @ApiProperty()
  @IsBoolean()
  isVisible!: boolean;
}

class VenueImageResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  url!: string;
}

export class OwnerVenueResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ nullable: true, type: String })
  businessName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  contactPhone!: string | null;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  wardId!: string | null;

  @ApiProperty({ nullable: true, type: LocationDto })
  location!: LocationDto | null;

  @ApiProperty({ type: [String] })
  amenities!: string[];

  @ApiProperty({ type: [Number] })
  allowedDurations!: number[];

  @ApiProperty({ type: [VenueImageResponse], description: 'The first image is the cover' })
  images!: VenueImageResponse[];

  @ApiProperty({ type: [OpeningHoursDto] })
  hours!: OpeningHoursDto[];

  @ApiProperty()
  isVisible!: boolean;

  @ApiProperty({ enum: VenueItem, isArray: true, description: 'Needed before going visible' })
  missing!: VenueItem[];
}
