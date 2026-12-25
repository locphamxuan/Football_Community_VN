import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsEnum, IsString, Length, Matches, MaxLength } from 'class-validator';
import { IsPhone } from '../../common/validation/field.decorators.js';
import { ProfileResponse } from '../users/users.dto.js';
import { OtpPurpose } from './otp.service.js';

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

export class RequestOtpDto {
  @IsPhone()
  phone!: string;

  @ApiProperty({ enum: OtpPurpose })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class OtpSentResponse {
  @ApiProperty({ description: 'Seconds to wait before asking for another code' })
  resendAfterSeconds!: number;
}

class PhoneWithOtpDto {
  @IsPhone()
  phone!: string;

  @ApiProperty({ example: '123456' })
  @Matches(/^\d{6}$/)
  otp!: string;
}

export class RegisterDto extends PhoneWithOtpDto {
  @ApiProperty({ minLength: MIN_PASSWORD, maxLength: MAX_PASSWORD })
  @IsString()
  @Length(MIN_PASSWORD, MAX_PASSWORD)
  password!: string;

  @ApiProperty({ enum: [true] })
  @Equals(true)
  acceptTerms!: boolean;

  @ApiProperty({ enum: [true], description: 'Consent to the use of personal data' })
  @Equals(true)
  acceptDataUse!: boolean;
}

export class ResetPasswordDto extends PhoneWithOtpDto {
  @ApiProperty({ minLength: MIN_PASSWORD, maxLength: MAX_PASSWORD })
  @IsString()
  @Length(MIN_PASSWORD, MAX_PASSWORD)
  newPassword!: string;
}

export class LoginDto {
  @IsPhone()
  phone!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(MAX_PASSWORD)
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MaxLength(MAX_PASSWORD)
  currentPassword!: string;

  @ApiProperty({ minLength: MIN_PASSWORD, maxLength: MAX_PASSWORD })
  @IsString()
  @Length(MIN_PASSWORD, MAX_PASSWORD)
  newPassword!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @MaxLength(100)
  refreshToken!: string;
}

export class TokensResponse {
  @ApiProperty({ description: 'Valid for 15 minutes' })
  accessToken!: string;

  @ApiProperty({ description: 'Valid for 30 days and only once' })
  refreshToken!: string;
}

export class SessionResponse extends TokensResponse {
  @ApiProperty({ type: ProfileResponse })
  user!: ProfileResponse;
}
