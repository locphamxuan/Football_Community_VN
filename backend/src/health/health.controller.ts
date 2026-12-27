import { Controller, Get, HttpStatus } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/auth/auth.decorators.js';
import { AppException } from '../common/errors/app.exception.js';
import { PrismaService } from '../database/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

const CHECK_TIMEOUT_MS = 2_000;
const STATES = ['up', 'down'] as const;
type State = (typeof STATES)[number];

class HealthResponse {
  @ApiProperty({ enum: STATES })
  postgres!: State;

  @ApiProperty({ enum: STATES })
  redis!: State;
}

async function check(probe: Promise<unknown>): Promise<State> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<State>((resolve) => {
    timer = setTimeout(resolve, CHECK_TIMEOUT_MS, 'down');
  });
  const result = probe.then(
    (): State => 'up',
    (): State => 'down',
  );
  try {
    return await Promise.race([result, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Kiểm tra kết nối Postgres và Redis' })
  @ApiOkResponse({ type: HealthResponse })
  @ApiServiceUnavailableResponse({ description: 'Postgres or Redis is unreachable' })
  async getHealth(): Promise<HealthResponse> {
    const [postgres, redis] = await Promise.all([
      check(this.prisma.$queryRaw`SELECT 1`),
      check(this.redis.client.ping()),
    ]);
    const health: HealthResponse = { postgres, redis };
    if (postgres === 'down' || redis === 'down') {
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'SERVICE_UNAVAILABLE',
        'Hệ thống tạm thời gián đoạn',
        health,
      );
    }
    return health;
  }
}
