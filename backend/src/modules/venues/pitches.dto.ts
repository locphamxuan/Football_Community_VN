import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsIn, IsUUID } from 'class-validator';
import { IsTrimmedText, NotNullWhenPresent } from '../../common/validation/field.decorators.js';
import { PitchStatus } from '../../generated/prisma/enums.js';

export const PITCH_TYPES = [5, 7, 11];

export class CreatePitchDto {
  @IsTrimmedText(1, 50)
  name!: string;

  @ApiProperty({ enum: PITCH_TYPES, description: 'Players per side' })
  @IsIn(PITCH_TYPES)
  type!: number;

  @ApiProperty({
    required: false,
    type: [String],
    description: 'For a combined pitch: at least two smaller pitches of the same venue',
  })
  @NotNullWhenPresent()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  componentIds?: string[];
}

export class UpdatePitchDto {
  @NotNullWhenPresent()
  @IsTrimmedText(1, 50)
  name?: string;

  @ApiProperty({ required: false, enum: PitchStatus })
  @NotNullWhenPresent()
  @IsEnum(PitchStatus)
  status?: PitchStatus;
}

export class PitchResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: PITCH_TYPES })
  type!: number;

  @ApiProperty({ enum: PitchStatus })
  status!: PitchStatus;

  @ApiProperty({ type: [String], description: 'Empty unless this is a combined pitch' })
  componentIds!: string[];
}
