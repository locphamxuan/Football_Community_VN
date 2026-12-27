import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import type { Page } from '../../common/pagination/pagination.js';
import { Role } from '../../generated/prisma/enums.js';
import {
  BlockResponse,
  BookingPage,
  BookingResponse,
  CalendarQuery,
  CalendarResponse,
  CancelBookingDto,
  CreateBlockDto,
  CreateWalkInDto,
  ListBookingsQuery,
  type ListedBooking,
} from './bookings.dto.js';
import { BookingsService } from './bookings.service.js';

@ApiTags('owner')
@ApiBearerAuth()
@Roles(Role.OWNER)
@Controller('owner')
export class OwnerScheduleController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('calendar')
  @ApiOperation({ summary: 'Lịch sân theo ngày hoặc tuần' })
  @ApiOkResponse({ type: CalendarResponse })
  getCalendar(
    @CurrentUser() { id }: AuthUser,
    @Query() query: CalendarQuery,
  ): Promise<CalendarResponse> {
    return this.bookings.getCalendar(id, query);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Danh sách lượt đặt, lọc theo ngày, sân con, trạng thái, nguồn' })
  @ApiOkResponse({ type: BookingPage })
  listBookings(
    @CurrentUser() { id }: AuthUser,
    @Query() query: ListBookingsQuery,
  ): Promise<Page<ListedBooking>> {
    return this.bookings.list(id, query);
  }

  @Post('walk-ins')
  @ApiOperation({ summary: 'Nhập khách gọi điện hoặc đến trực tiếp' })
  @ApiCreatedResponse({ type: BookingResponse })
  createWalkIn(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: CreateWalkInDto,
  ): Promise<BookingResponse> {
    return this.bookings.createWalkIn(id, dto);
  }

  @Post('bookings/:bookingId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Hủy lượt đặt kèm lý do, mở lại khung giờ' })
  @ApiOkResponse({ type: BookingResponse })
  cancelBooking(
    @CurrentUser() { id }: AuthUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: CancelBookingDto,
  ): Promise<BookingResponse> {
    return this.bookings.cancelByOwner(id, bookingId, dto.reason);
  }

  @Post('blocks')
  @ApiOperation({ summary: 'Khóa giờ một sân con để bảo trì hoặc nghỉ' })
  @ApiCreatedResponse({ type: BlockResponse })
  createBlock(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: CreateBlockDto,
  ): Promise<BlockResponse> {
    return this.bookings.createBlock(id, dto);
  }

  @Delete('blocks/:blockId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mở lại giờ đã khóa' })
  @ApiNoContentResponse()
  removeBlock(
    @CurrentUser() { id }: AuthUser,
    @Param('blockId', ParseUUIDPipe) blockId: string,
  ): Promise<void> {
    return this.bookings.removeBlock(id, blockId);
  }
}
