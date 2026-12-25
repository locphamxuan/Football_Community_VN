import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators.js';
import { PrismaService } from '../../database/prisma.service.js';

class AreaResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Quận 1' })
  name!: string;

  @ApiProperty({ example: 'TP. Hồ Chí Minh' })
  province!: string;
}

@ApiTags('areas')
@Public()
@Controller('areas')
export class AreasController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ type: [AreaResponse] })
  async list(): Promise<AreaResponse[]> {
    const areas = await this.prisma.area.findMany({
      include: { province: true },
      orderBy: [{ province: { name: 'asc' } }, { sortOrder: 'asc' }],
    });
    return areas.map(({ id, name, province }) => ({ id, name, province: province.name }));
  }
}
