import { Injectable } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';
import { SmsSender } from './sms.sender.js';

const KEEP_SECONDS = 600;

/** Keeps the last message per phone in Redis, because OTPs must never reach the logs. */
@Injectable()
export class FakeSmsSender extends SmsSender {
  constructor(private readonly redis: RedisService) {
    super();
  }

  async send(phone: string, text: string): Promise<void> {
    await this.redis.client.set(`fake-sms:${phone}`, text, 'EX', KEEP_SECONDS);
  }
}
