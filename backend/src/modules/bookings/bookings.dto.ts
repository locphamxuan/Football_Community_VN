import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { AnyOf, OptionalDay, SearchText } from '../../common/pagination/filters.js';
import { PageInfo, PageQuery } from '../../common/pagination/pagination.js';
import {
  IsContactPhone,
  IsDay,
  IsInstant,
  IsTrimmedText,
} from '../../common/validation/field.decorators.js';
import { BookingSource, BookingStatus } from '../../generated/prisma/enums.js';

export class CreateWalkInDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  pitchId!: string;

  @IsInstant()
  startAt!: Date;

  @IsInstant()
  endAt!: Date;

  @IsTrimmedText(1, 100)
  customerName!: string;

  @IsOptional()
  @IsContactPhone()
  customerPhone?: string | null;
}

export class CancelBookingDto {
  @IsTrimmedText(3, 300)
  reason!: string;
}

export class CreateBlockDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  pitchId!: string;

  @IsInstant()
  startAt!: Date;

  @IsInstant()
  endAt!: Date;

  @IsTrimmedText(1, 200)
  reason!: string;
}

export class CalendarQuery {
  @IsDay()
  from!: string;

  @ApiPropertyOptional({ enum: [1, 7], default: 1 })
  @Type(() => Number)
  @IsIn([1, 7])
  days = 1;
}

export class BookingResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'K7M2QX9A' })
  code!: string;

  @ApiProperty({ format: 'uuid' })
  pitchId!: string;

  @ApiProperty({ enum: BookingSource })
  source!: BookingSource;

  @ApiProperty({ enum: BookingStatus })
  status!: BookingStatus;

  @ApiProperty()
  customerName!: string;

  @ApiProperty({ nullable: true, type: String })
  customerPhone!: string | null;

  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;

  @ApiProperty({ description: 'VND' })
  totalAmount!: number;
}

const BOOKING_SORTS = ['startAt', 'createdAt', 'totalAmount'] as const;

export class ListBookingsQuery extends PageQuery {
  @ApiPropertyOptional({
    enum: BOOKING_SORTS,
    default: 'startAt',
    description: '`startAt` is the match time, `createdAt` is when the booking was made',
  })
  @IsIn(BOOKING_SORTS)
  sortBy: (typeof BOOKING_SORTS)[number] = 'startAt';

  @SearchText('Booking code, customer name or phone')
  q?: string;

  @AnyOf(BookingStatus)
  status?: BookingStatus[];

  @AnyOf(BookingSource)
  source?: BookingSource[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  pitchId?: string;

  @OptionalDay('First match day')
  from?: string;

  @OptionalDay('Last match day, included')
  to?: string;
}

export class ListedBooking extends BookingResponse {
  @ApiProperty()
  pitchName!: string;

  @ApiProperty({ nullable: true, type: String })
  cancelReason!: string | null;

  @ApiProperty()
  createdAt!: Date;
}

export class BookingPage extends PageInfo {
  @ApiProperty({ type: [ListedBooking] })
  items!: ListedBooking[];
}

export class BlockResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  pitchId!: string;

  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;

  @ApiProperty()
  reason!: string;
}

const BUSY_PITCHES = {
  type: [String] as [StringConstructor],
  description: 'Every pitch that cannot be used at this time, including combined pitches',
};

class CalendarBooking extends BookingResponse {
  @ApiProperty(BUSY_PITCHES)
  busyPitchIds!: string[];
}

class CalendarBlock extends BlockResponse {
  @ApiProperty(BUSY_PITCHES)
  busyPitchIds!: string[];
}

class CalendarPitch {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  type!: number;

  @ApiProperty({ description: 'False when the pitch or one of its components is in maintenance' })
  isActive!: boolean;
}

class OpenRange {
  @ApiProperty()
  startAt!: Date;

  @ApiProperty()
  endAt!: Date;
}

export class CalendarResponse {
  @ApiProperty({ type: [CalendarPitch] })
  pitches!: CalendarPitch[];

  @ApiProperty({ type: [OpenRange] })
  openRanges!: OpenRange[];

  @ApiProperty({ type: [CalendarBooking] })
  bookings!: CalendarBooking[];

  @ApiProperty({ type: [CalendarBlock] })
  blocks!: CalendarBlock[];
}
