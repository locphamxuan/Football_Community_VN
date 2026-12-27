import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { AnyOf, OptionalDay, SearchText } from '../../common/pagination/filters.js';
import { PageInfo, PageQuery } from '../../common/pagination/pagination.js';
import { IsTrimmedText } from '../../common/validation/field.decorators.js';
import { MapsStatus, OwnerRequestStatus } from '../../generated/prisma/enums.js';

export class SubmitOwnerRequestDto {
  @IsTrimmedText(2, 100)
  venueName!: string;

  @IsTrimmedText(5, 200)
  address!: string;
}

export class OwnerRequestResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  venueName!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({
    enum: MapsStatus,
    description: 'NOT_FOUND: the sender must add the venue to Google Maps and submit again',
  })
  mapsStatus!: MapsStatus;

  @ApiProperty({ enum: OwnerRequestStatus })
  status!: OwnerRequestStatus;

  @ApiProperty({ nullable: true, type: String })
  rejectReason!: string | null;

  @ApiProperty()
  createdAt!: Date;
}

const OWNER_REQUEST_SORTS = ['createdAt', 'status'] as const;

export class ListOwnerRequestsQuery extends PageQuery {
  @ApiPropertyOptional({
    enum: OWNER_REQUEST_SORTS,
    default: 'createdAt',
    description: '`status` goes PENDING, APPROVED, REJECTED, then oldest first',
  })
  @IsIn(OWNER_REQUEST_SORTS)
  sortBy: (typeof OWNER_REQUEST_SORTS)[number] = 'createdAt';

  @SearchText('Venue name, address, or name or phone of the sender')
  q?: string;

  @AnyOf(OwnerRequestStatus)
  status?: OwnerRequestStatus[];

  @AnyOf(MapsStatus)
  mapsStatus?: MapsStatus[];

  @OptionalDay('First day the request was sent')
  from?: string;

  @OptionalDay('Last day the request was sent, included')
  to?: string;
}

export class AdminOwnerRequestResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  venueName!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ enum: MapsStatus })
  mapsStatus!: MapsStatus;

  @ApiProperty({ enum: OwnerRequestStatus })
  status!: OwnerRequestStatus;

  @ApiProperty({ nullable: true, type: String })
  requesterName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  requesterPhone!: string | null;

  @ApiProperty({ nullable: true, type: Date })
  phoneVerifiedAt!: Date | null;

  @ApiProperty({ nullable: true, type: String })
  verifyNote!: string | null;

  @ApiProperty()
  createdAt!: Date;
}

export class AdminOwnerRequestPage extends PageInfo {
  @ApiProperty({ type: [AdminOwnerRequestResponse] })
  items!: AdminOwnerRequestResponse[];
}

class MapsPlaceResponse {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty({ nullable: true, type: String, description: 'The number the Admin must call' })
  phone!: string | null;

  @ApiProperty({ nullable: true, type: String })
  mapsUrl!: string | null;
}

export class AdminOwnerRequestDetail extends AdminOwnerRequestResponse {
  @ApiProperty({ nullable: true, type: MapsPlaceResponse })
  place!: MapsPlaceResponse | null;
}
