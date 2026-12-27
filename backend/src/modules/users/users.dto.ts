import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { IsTrimmedText, NotNullWhenPresent } from '../../common/validation/field.decorators.js';
import { PlayerPosition, Role } from '../../generated/prisma/enums.js';

export class UpdateProfileDto {
  @NotNullWhenPresent()
  @IsTrimmedText(2, 50)
  name?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;

  @ApiPropertyOptional({ enum: PlayerPosition, nullable: true })
  @IsOptional()
  @IsEnum(PlayerPosition)
  preferredPosition?: PlayerPosition | null;
}

/** The account as its own holder sees it. Never return it to other people: it has the phone. */
export class ProfileResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '+84901234567' })
  phone!: string;

  @ApiProperty({ nullable: true, type: String })
  email!: string | null;

  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiProperty({ nullable: true, type: String })
  name!: string | null;

  @ApiProperty({ nullable: true, type: String })
  avatarUrl!: string | null;

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  areaId!: string | null;

  @ApiProperty({ nullable: true, enum: PlayerPosition })
  preferredPosition!: PlayerPosition | null;
}
