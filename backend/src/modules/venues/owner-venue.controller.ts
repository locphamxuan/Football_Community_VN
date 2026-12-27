import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth/auth.decorators.js';
import { ImageUpload, parseImage, type UploadedImage } from '../../common/files/image-upload.js';
import { Role } from '../../generated/prisma/enums.js';
import { DepositSettingsResponse, SaveDepositSettingsDto } from './deposit-settings.dto.js';
import { DepositSettingsService } from './deposit-settings.service.js';
import { CreatePitchDto, PitchResponse, UpdatePitchDto } from './pitches.dto.js';
import { PitchesService } from './pitches.service.js';
import { PricesResponse, ReplacePricesDto } from './prices.dto.js';
import { PricesService } from './prices.service.js';
import {
  OwnerVenueResponse,
  ReplaceHoursDto,
  SetVisibilityDto,
  UpdateVenueDto,
} from './venues.dto.js';
import { VenuesService } from './venues.service.js';

/** Every route works on the venue of the signed-in owner, so no route takes a venue ID. */
@ApiTags('owner')
@ApiBearerAuth()
@Roles(Role.OWNER)
@Controller('owner')
export class OwnerVenueController {
  constructor(
    private readonly venues: VenuesService,
    private readonly pitches: PitchesService,
    private readonly prices: PricesService,
    private readonly depositSettings: DepositSettingsService,
  ) {}

  @Get('venue')
  @ApiOperation({ summary: 'Xem cụm sân của tôi và các mục còn thiếu' })
  @ApiOkResponse({ type: OwnerVenueResponse })
  getVenue(@CurrentUser() { id }: AuthUser): Promise<OwnerVenueResponse> {
    return this.venues.get(id);
  }

  @Patch('venue')
  @ApiOperation({ summary: 'Sửa thông tin cụm sân' })
  @ApiOkResponse({ type: OwnerVenueResponse })
  updateVenue(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: UpdateVenueDto,
  ): Promise<OwnerVenueResponse> {
    return this.venues.update(id, dto);
  }

  @Put('venue/hours')
  @ApiOperation({ summary: 'Thay toàn bộ giờ mở cửa' })
  @ApiOkResponse({ type: OwnerVenueResponse })
  replaceHours(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: ReplaceHoursDto,
  ): Promise<OwnerVenueResponse> {
    return this.venues.replaceHours(id, dto.hours);
  }

  @Put('venue/visibility')
  @ApiOperation({ summary: 'Bật hoặc tắt hiển thị cụm sân' })
  @ApiOkResponse({ type: OwnerVenueResponse })
  setVisibility(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: SetVisibilityDto,
  ): Promise<OwnerVenueResponse> {
    return this.venues.setVisibility(id, dto.isVisible);
  }

  @Post('venue/images')
  @ApiOperation({ summary: 'Thêm ảnh cụm sân' })
  @ImageUpload()
  @ApiCreatedResponse({ type: OwnerVenueResponse })
  addImage(
    @CurrentUser() { id }: AuthUser,
    @UploadedFile() file?: UploadedImage,
  ): Promise<OwnerVenueResponse> {
    return this.venues.addImage(id, parseImage(file));
  }

  @Delete('venue/images/:imageId')
  @ApiOperation({ summary: 'Xóa ảnh cụm sân' })
  @ApiOkResponse({ type: OwnerVenueResponse })
  removeImage(
    @CurrentUser() { id }: AuthUser,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ): Promise<OwnerVenueResponse> {
    return this.venues.removeImage(id, imageId);
  }

  @Get('pitches')
  @ApiOperation({ summary: 'Danh sách sân con' })
  @ApiOkResponse({ type: [PitchResponse] })
  listPitches(@CurrentUser() { id }: AuthUser): Promise<PitchResponse[]> {
    return this.pitches.list(id);
  }

  @Post('pitches')
  @ApiOperation({ summary: 'Tạo sân con hoặc sân ghép' })
  @ApiCreatedResponse({ type: [PitchResponse], description: 'All pitches of the venue' })
  createPitch(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: CreatePitchDto,
  ): Promise<PitchResponse[]> {
    return this.pitches.create(id, dto);
  }

  @Patch('pitches/:pitchId')
  @ApiOperation({ summary: 'Đổi tên hoặc trạng thái sân con' })
  @ApiOkResponse({ type: [PitchResponse], description: 'All pitches of the venue' })
  updatePitch(
    @CurrentUser() { id }: AuthUser,
    @Param('pitchId', ParseUUIDPipe) pitchId: string,
    @Body() dto: UpdatePitchDto,
  ): Promise<PitchResponse[]> {
    return this.pitches.update(id, pitchId, dto);
  }

  @Delete('pitches/:pitchId')
  @ApiOperation({ summary: 'Xóa sân con' })
  @ApiOkResponse({ type: [PitchResponse], description: 'All pitches of the venue' })
  removePitch(
    @CurrentUser() { id }: AuthUser,
    @Param('pitchId', ParseUUIDPipe) pitchId: string,
  ): Promise<PitchResponse[]> {
    return this.pitches.remove(id, pitchId);
  }

  @Get('prices')
  @ApiOperation({ summary: 'Xem bảng giá, giờ chưa có giá và các ngày lễ sắp tới' })
  @ApiOkResponse({ type: PricesResponse })
  getPrices(@CurrentUser() { id }: AuthUser): Promise<PricesResponse> {
    return this.prices.get(id);
  }

  @Put('prices')
  @ApiOperation({ summary: 'Thay toàn bộ bảng giá' })
  @ApiOkResponse({ type: PricesResponse })
  replacePrices(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: ReplacePricesDto,
  ): Promise<PricesResponse> {
    return this.prices.replace(id, dto.rules);
  }

  @Get('deposit-settings')
  @ApiOperation({ summary: 'Xem mức cọc, mốc hủy và tài khoản nhận tiền' })
  @ApiOkResponse({ type: DepositSettingsResponse })
  getDepositSettings(@CurrentUser() { id }: AuthUser): Promise<DepositSettingsResponse> {
    return this.depositSettings.get(id);
  }

  @Put('deposit-settings')
  @ApiOperation({ summary: 'Lưu mức cọc, mốc hủy và tài khoản nhận tiền' })
  @ApiOkResponse({ type: DepositSettingsResponse })
  saveDepositSettings(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: SaveDepositSettingsDto,
  ): Promise<DepositSettingsResponse> {
    return this.depositSettings.save(id, dto);
  }
}
