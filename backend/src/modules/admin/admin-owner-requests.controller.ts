import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles } from '../../common/auth/auth.decorators.js';
import type { Page } from '../../common/pagination/pagination.js';
import { IsTrimmedText } from '../../common/validation/field.decorators.js';
import { Role } from '../../generated/prisma/enums.js';
import {
  AdminOwnerRequestDetail,
  AdminOwnerRequestPage,
  type AdminOwnerRequestResponse,
  ListOwnerRequestsQuery,
} from '../users/owner-requests.dto.js';
import { OwnerRequestsService } from '../users/owner-requests.service.js';

class ApproveOwnerRequestDto {
  /** Result of the call to the phone number shown on Google Maps. */
  @IsTrimmedText(5, 500)
  verifyNote!: string;
}

class RejectOwnerRequestDto {
  /** Shown to the person who sent the request. */
  @IsTrimmedText(5, 500)
  reason!: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/owner-requests')
export class AdminOwnerRequestsController {
  constructor(private readonly ownerRequests: OwnerRequestsService) {}

  @Get()
  @ApiOkResponse({ type: AdminOwnerRequestPage })
  list(@Query() query: ListOwnerRequestsQuery): Promise<Page<AdminOwnerRequestResponse>> {
    return this.ownerRequests.list(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminOwnerRequestDetail })
  getDetail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminOwnerRequestDetail> {
    return this.ownerRequests.getDetail(id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  approve(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveOwnerRequestDto,
  ): Promise<void> {
    return this.ownerRequests.approve(admin.id, id, dto.verifyNote);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  reject(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectOwnerRequestDto,
  ): Promise<void> {
    return this.ownerRequests.reject(admin.id, id, dto.reason);
  }
}
