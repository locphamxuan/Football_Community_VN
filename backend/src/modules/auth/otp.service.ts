import { createHmac, randomInt } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { SmsSender } from '../../integrations/sms/sms.sender.js';
import { RedisService } from '../../redis/redis.service.js';

export enum OtpPurpose {
  REGISTER = 'REGISTER',
  RESET_PASSWORD = 'RESET_PASSWORD',
}

const TTL_SECONDS = 5 * 60;
const MAX_WRONG_ATTEMPTS = 5;
export const RESEND_SECONDS = 60;
const HOUR_SECONDS = 60 * 60;
const MAX_PER_PHONE_PER_HOUR = 5;
const MAX_PER_IP_PER_HOUR = 30;

/** Checks and consumes in one step, so parallel guesses cannot get extra attempts. */
const VERIFY_SCRIPT = `
local hash = redis.call('HGET', KEYS[1], 'hash')
if not hash then return 'EXPIRED' end
if hash == ARGV[1] then redis.call('DEL', KEYS[1]) return 'OK' end
if redis.call('HINCRBY', KEYS[1], 'wrong', 1) >= tonumber(ARGV[2]) then
  redis.call('DEL', KEYS[1])
end
return 'WRONG'`;

@Injectable()
export class OtpService {
  private readonly key: Buffer;

  constructor(
    private readonly redis: RedisService,
    private readonly sms: SmsSender,
    @Inject(ENV) env: Env,
  ) {
    this.key = Buffer.from(env.DATA_ENCRYPTION_KEY, 'base64');
  }

  /** Counts every request, also refused ones, so nobody can test many phone numbers. */
  async assertIpCanAsk(ip: string): Promise<void> {
    await this.limit(`otp-limit:ip:${ip}`, HOUR_SECONDS, MAX_PER_IP_PER_HOUR);
  }

  /** A new code replaces the previous one for the same purpose. Only sent codes count. */
  async send(phone: string, purpose: OtpPurpose): Promise<void> {
    await this.limit(`otp-limit:resend:${phone}`, RESEND_SECONDS, 1);
    await this.limit(`otp-limit:phone:${phone}`, HOUR_SECONDS, MAX_PER_PHONE_PER_HOUR);
    const code = randomInt(1_000_000).toString().padStart(6, '0');
    const key = this.redisKey(phone, purpose);
    await this.redis.client
      .multi()
      .del(key)
      .hset(key, 'hash', this.hash(phone, purpose, code))
      .expire(key, TTL_SECONDS)
      .exec();
    await this.sms.send(phone, `Ma xac minh cua ban la ${code}, het han sau 5 phut.`);
  }

  async consume(phone: string, purpose: OtpPurpose, code: string): Promise<void> {
    const result = await this.redis.client.eval(
      VERIFY_SCRIPT,
      1,
      this.redisKey(phone, purpose),
      this.hash(phone, purpose, code),
      MAX_WRONG_ATTEMPTS,
    );
    if (result === 'OK') return;
    throw result === 'WRONG'
      ? new AppException(HttpStatus.BAD_REQUEST, 'OTP_INCORRECT', 'Mã xác minh không đúng')
      : new AppException(
          HttpStatus.BAD_REQUEST,
          'OTP_EXPIRED',
          'Mã xác minh đã hết hạn, vui lòng lấy mã mới',
        );
  }

  private async limit(key: string, windowSeconds: number, max: number): Promise<void> {
    const { count, ttlSeconds } = await this.redis.hit(key, windowSeconds);
    if (count > max) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        'OTP_LIMIT_REACHED',
        'Bạn lấy mã quá nhiều lần, vui lòng chờ rồi thử lại',
        { retryAfterSeconds: ttlSeconds },
      );
    }
  }

  private redisKey(phone: string, purpose: OtpPurpose): string {
    return `otp:${purpose}:${phone}`;
  }

  /** Keyed, because a plain hash of six digits can be reversed by trying them all. */
  private hash(phone: string, purpose: OtpPurpose, code: string): string {
    return createHmac('sha256', this.key).update(`otp:${purpose}:${phone}:${code}`).digest('hex');
  }
}
