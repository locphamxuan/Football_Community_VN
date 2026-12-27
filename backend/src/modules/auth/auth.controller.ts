import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Public } from '../../common/auth/auth.decorators.js';
import {
  ChangePasswordDto,
  LoginDto,
  OtpSentResponse,
  RefreshTokenDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  SessionResponse,
  TokensResponse,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { RESEND_SECONDS } from './otp.service.js';
import { SessionsService } from './sessions.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
  ) {}

  @Public()
  @Post('otp')
  @ApiOperation({ summary: 'Gửi mã OTP để đăng ký hoặc đặt lại mật khẩu' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: OtpSentResponse })
  async requestOtp(@Body() dto: RequestOtpDto, @Ip() ip: string): Promise<OtpSentResponse> {
    await this.auth.requestOtp(dto, ip);
    return { resendAfterSeconds: RESEND_SECONDS };
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản người dùng bằng OTP' })
  @ApiCreatedResponse({ type: SessionResponse })
  register(@Body() dto: RegisterDto): Promise<SessionResponse> {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Đăng nhập bằng số điện thoại hoặc email' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: SessionResponse })
  login(@Body() dto: LoginDto): Promise<SessionResponse> {
    return this.auth.login(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Đổi refresh token lấy cặp token mới' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TokensResponse })
  refresh(@Body() dto: RefreshTokenDto): Promise<TokensResponse> {
    return this.sessions.rotate(dto.refreshToken);
  }

  @Public()
  @Post('logout')
  @ApiOperation({ summary: 'Đăng xuất phiên hiện tại' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  logout(@Body() dto: RefreshTokenDto): Promise<void> {
    return this.sessions.close(dto.refreshToken);
  }

  @Public()
  @Post('password/reset')
  @ApiOperation({ summary: 'Đặt lại mật khẩu bằng OTP' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.auth.resetPassword(dto);
  }

  @ApiBearerAuth()
  @Post('password/change')
  @ApiOperation({ summary: 'Đổi mật khẩu và đăng xuất các thiết bị khác' })
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TokensResponse })
  changePassword(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<TokensResponse> {
    return this.auth.changePassword(id, dto);
  }
}
