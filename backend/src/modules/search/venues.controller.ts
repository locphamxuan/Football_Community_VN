import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import type { Page } from '../../common/pagination/pagination.js';
import {
  AvailabilityQuery,
  SearchVenuesQuery,
  SlotResponse,
  VenueDetail,
  type VenueSummary,
  VenueSummaryPage,
} from './search.dto.js';
import { SearchService } from './search.service.js';

@ApiTags('venues')
@Public()
@Controller('venues')
export class VenuesController {
  constructor(private readonly service: SearchService) {}

  @Get()
  @ApiOperation({ summary: 'Tìm sân theo vị trí, khu vực, loại sân, giá và giờ trống' })
  @ApiOkResponse({ type: VenueSummaryPage })
  search(@Query() query: SearchVenuesQuery): Promise<Page<VenueSummary>> {
    return this.service.search(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết cụm sân' })
  @ApiOkResponse({ type: VenueDetail })
  getDetail(@Param('id', ParseUUIDPipe) id: string): Promise<VenueDetail> {
    return this.service.getDetail(id);
  }

  @Get(':id/availability')
  @ApiOperation({ summary: 'Khung giờ trống theo ngày, loại sân và thời lượng' })
  @ApiOkResponse({ type: [SlotResponse] })
  getAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AvailabilityQuery,
  ): Promise<SlotResponse[]> {
    return this.service.getAvailability(id, query);
  }
}
