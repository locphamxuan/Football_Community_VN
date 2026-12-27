import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';

class WardResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Phường Sài Gòn' })
  name!: string;
}

class AreaResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Quận 1' })
  name!: string;

  @ApiProperty({ format: 'uuid' })
  provinceId!: string;

  @ApiProperty({ example: 'TP. Hồ Chí Minh' })
  province!: string;

  @ApiProperty({ type: [WardResponse] })
  wards!: WardResponse[];
}

@ApiTags('areas')
@Public()
@Controller('areas')
export class AreasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách khu vực và phường, xã' })
  @ApiOkResponse({ type: [AreaResponse] })
  async list(): Promise<AreaResponse[]> {
    const areas = await this.prisma.area.findMany({
      include: {
        province: true,
        wards: { select: { id: true, name: true }, orderBy: { name: 'asc' } },
      },
      orderBy: [{ province: { name: 'asc' } }, { sortOrder: 'asc' }],
    });
    return areas.map(({ id, name, province, wards }) => ({
      id,
      name,
      provinceId: province.id,
      province: province.name,
      wards,
    }));
  }
}
