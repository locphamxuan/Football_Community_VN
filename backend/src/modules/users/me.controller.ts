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
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth/auth.decorators.js';
import { AppException } from '../../common/errors/app.exception.js';
import { Role } from '../../generated/prisma/enums.js';
import { OwnerRequestResponse, SubmitOwnerRequestDto } from './owner-requests.dto.js';
import { OwnerRequestsService } from './owner-requests.service.js';
import { ProfileResponse, UpdateProfileDto } from './users.dto.js';
import { UsersService } from './users.service.js';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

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
  @ApiOkResponse({ type: ProfileResponse })
  async getProfile(@CurrentUser() { id }: AuthUser): Promise<ProfileResponse> {
    const user = await this.users.findActiveById(id);
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'Tài khoản không còn tồn tại');
    }
    return this.users.toProfile(user);
  }

  @Patch()
  @ApiOkResponse({ type: ProfileResponse })
  updateProfile(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileResponse> {
    return this.users.updateProfile(id, dto);
  }

  @Put('avatar')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_AVATAR_BYTES, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiOkResponse({ type: ProfileResponse })
  setAvatar(
    @CurrentUser() { id }: AuthUser,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<ProfileResponse> {
    if (!file) throw new AppException(HttpStatus.BAD_REQUEST, 'FILE_REQUIRED', 'Bạn chưa chọn ảnh');
    return this.users.setAvatar(id, file.buffer);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  deleteAccount(@CurrentUser() { id }: AuthUser): Promise<void> {
    return this.users.deleteAccount(id);
  }

  @Post('owner-request')
  @Roles(Role.USER)
  @ApiCreatedResponse({ type: OwnerRequestResponse })
  submitOwnerRequest(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: SubmitOwnerRequestDto,
  ): Promise<OwnerRequestResponse> {
    return this.ownerRequests.submit(id, dto);
  }

  @Get('owner-request')
  @ApiOkResponse({ type: OwnerRequestResponse })
  getOwnerRequest(@CurrentUser() { id }: AuthUser): Promise<OwnerRequestResponse> {
    return this.ownerRequests.getLatest(id);
  }
}
