import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches } from 'class-validator';
import { IsTrimmedText } from '../../common/validation/field.decorators.js';

export class SaveDepositSettingsDto {
  @ApiProperty({ example: 30 })
  @IsInt()
  depositPercent!: number;

  @ApiProperty({ example: 24, description: 'Hours before the match' })
  @IsInt()
  cancelBeforeHours!: number;

  @ApiProperty({ example: '970436', description: 'Bank identification number (NAPAS)' })
  @Matches(/^\d{6}$/)
  bankBin!: string;

  @ApiProperty({ example: '0123456789' })
  @Matches(/^[0-9A-Za-z]{6,19}$/)
  bankAccountNumber!: string;

  @IsTrimmedText(2, 100)
  bankAccountName!: string;
}

class LimitsResponse {
  @ApiProperty()
  min!: number;

  @ApiProperty()
  max!: number;
}

class DepositSettingsValues {
  @ApiProperty()
  depositPercent!: number;

  @ApiProperty()
  cancelBeforeHours!: number;

  @ApiProperty()
  bankBin!: string;

  @ApiProperty({ example: '6789' })
  bankAccountLast4!: string;

  @ApiProperty()
  bankAccountName!: string;
}

export class DepositSettingsResponse {
  @ApiProperty({ nullable: true, type: DepositSettingsValues })
  settings!: DepositSettingsValues | null;

  @ApiProperty({ type: LimitsResponse })
  depositPercentLimits!: LimitsResponse;

  @ApiProperty({ type: LimitsResponse })
  cancelBeforeHoursLimits!: LimitsResponse;
}
