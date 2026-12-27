import { randomInt } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Test } from 'supertest';
import { UsersService } from '../../src/modules/users/users.service.js';
import { RedisService } from '../../src/redis/redis.service.js';

export const PASSWORD = 'mat-khau-dung';

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { id: string; phone: string; role: string };
}

const randomPhone = () => `09${randomInt(1e8).toString().padStart(8, '0')}`;
const randomIp = () => [10, randomInt(256), randomInt(256), randomInt(256)].join('.');

/** Calls the API like one person on their own network, so tests never share rate limits. */
export class Client {
  readonly phone = randomPhone();
  readonly ip = randomIp();
  token = '';

  constructor(readonly app: NestExpressApplication) {}

  send(method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, body?: object): Test {
    const req = request(this.app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('X-Forwarded-For', this.ip);
    if (this.token) void req.set('Authorization', `Bearer ${this.token}`);
    return body ? req.send(body) : req;
  }

  requestOtp(purpose = 'REGISTER'): Test {
    return this.send('post', '/auth/otp', { phone: this.phone, purpose });
  }

  /** Skips the 60-second wait between two codes. */
  async skipResendWait(): Promise<void> {
    await this.redis.del(`otp-limit:resend:${this.e164}`);
  }

  async readOtp(): Promise<string> {
    const sms = await this.redis.get(`fake-sms:${this.e164}`);
    const code = /\d{6}/.exec(sms ?? '')?.[0];
    if (!code) throw new Error('No OTP was sent');
    return code;
  }

  register(otp: string): Test {
    return this.send('post', '/auth/register', {
      phone: this.phone,
      otp,
      password: PASSWORD,
      acceptTerms: true,
      acceptDataUse: true,
    });
  }

  login(password = PASSWORD): Test {
    return this.send('post', '/auth/login', { phone: this.phone, password });
  }

  get redis() {
    return this.app.get(RedisService).client;
  }

  get e164(): string {
    return `+84${this.phone.slice(1)}`;
  }
}

export async function signUp(app: NestExpressApplication): Promise<Client & { session: Session }> {
  const client = new Client(app);
  await client.requestOtp().expect(200);
  const res = await client.register(await client.readOtp()).expect(201);
  const session = res.body as Session;
  client.token = session.accessToken;
  return Object.assign(client, { session });
}

let venueNumber = 0;
/** A venue no other test uses, because one place belongs to one owner. */
export const newVenue = () => ({
  venueName: `Sân ${String(Date.now())}-${String(venueNumber++)}`,
  address: '1 Lê Lợi, Quận 1',
});

/** Signs up a player and has an admin turn the account into an owner. */
export async function signUpOwner(app: NestExpressApplication, admin: Client): Promise<Client> {
  const owner = await signUp(app);
  const res = await owner.send('post', '/me/owner-request', newVenue()).expect(201);
  const { id } = res.body as { id: string };
  await admin
    .send('post', `/admin/owner-requests/${id}/approve`, { verifyNote: 'Đúng chủ sân' })
    .expect(204);
  return owner;
}

export async function signInAdmin(app: NestExpressApplication): Promise<Client> {
  const client = new Client(app);
  await app.get(UsersService).createAdmin(client.e164, PASSWORD);
  const res = await client.login().expect(200);
  client.token = (res.body as Session).accessToken;
  return client;
}
