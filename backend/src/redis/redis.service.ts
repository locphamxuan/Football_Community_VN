import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/** Increments and sets the expiry in one step, so a crash cannot leave a counter that never expires. */
const HIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count <= tonumber(ARGV[2]) then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { count, redis.call('TTL', KEYS[1]) }`;

@Injectable()
export class RedisService implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  readonly client: Redis;

  constructor(@Inject(ENV) env: Env) {
    this.client = new Redis(env.REDIS_URL);
    // ioredis reconnects by itself; without a listener the error would go unreported.
    this.client.on('error', (error: Error) => {
      this.logger.error(`Redis connection error: ${error.message}`);
    });
  }

  /**
   * Counts one use of `key`. The window starts at the first hit; the first `extendUntil` hits
   * restart it.
   */
  async hit(
    key: string,
    windowSeconds: number,
    extendUntil = 1,
  ): Promise<{ count: number; ttlSeconds: number }> {
    const [count, ttlSeconds] = (await this.client.eval(
      HIT_SCRIPT,
      1,
      key,
      windowSeconds,
      extendUntil,
    )) as [number, number];
    return { count, ttlSeconds };
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }
}
