import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth/auth.decorators.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ImageUpload, parseImage, type UploadedImage } from '../../common/files/image-upload.js';
import { Role } from '../../generated/prisma/enums.js';
import { OwnerRequestResponse, SubmitOwnerRequestDto } from './owner-requests.dto.js';
import { OwnerRequestsService } from './owner-requests.service.js';
import { ProfileResponse, UpdateProfileDto } from './users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Roles(Role.USER, Role.OWNER)
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly ownerRequests: OwnerRequestsService,
  ) {}

  @Get()
  @Roles(Role.USER, Role.OWNER, Role.ADMIN)
  @ApiOperation({ summary: 'Xem tài khoản đang đăng nhập' })
  @ApiOkResponse({ type: ProfileResponse })
  async getProfile(@CurrentUser() { id }: AuthUser): Promise<ProfileResponse> {
    const user = await this.users.findActiveById(id);
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'Tài khoản không còn tồn tại');
    }
    return this.users.toProfile(user);
  }

  @Patch()
  @ApiOperation({ summary: 'Sửa hồ sơ của tôi' })
  @ApiOkResponse({ type: ProfileResponse })
  updateProfile(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileResponse> {
    return this.users.updateProfile(id, dto);
  }

  @Put('avatar')
  @ApiOperation({ summary: 'Đổi ảnh đại diện' })
  @ImageUpload()
  @ApiOkResponse({ type: ProfileResponse })
  setAvatar(
    @CurrentUser() { id }: AuthUser,
    @UploadedFile() file?: UploadedImage,
  ): Promise<ProfileResponse> {
    return this.users.setAvatar(id, parseImage(file));
  }

  @Delete()
  @ApiOperation({ summary: 'Xóa tài khoản của tôi' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  deleteAccount(@CurrentUser() { id }: AuthUser): Promise<void> {
    return this.users.deleteAccount(id);
  }

  @Post('owner-request')
  @ApiOperation({ summary: 'Gửi yêu cầu làm chủ sân' })
  @Roles(Role.USER)
  @ApiCreatedResponse({ type: OwnerRequestResponse })
  submitOwnerRequest(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: SubmitOwnerRequestDto,
  ): Promise<OwnerRequestResponse> {
    return this.ownerRequests.submit(id, dto);
  }

  @Get('owner-request')
  @ApiOperation({ summary: 'Xem yêu cầu làm chủ sân gần nhất của tôi' })
  @ApiOkResponse({ type: OwnerRequestResponse })
  getOwnerRequest(@CurrentUser() { id }: AuthUser): Promise<OwnerRequestResponse> {
    return this.ownerRequests.getLatest(id);
  }
}
