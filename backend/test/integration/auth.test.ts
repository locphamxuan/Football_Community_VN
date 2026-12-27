import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../../src/database/prisma.service.js';
import { Client, PASSWORD, type Session, signUp } from './client.js';
import { createApp } from './create-app.js';

const wrongCode = (code: string) => (code === '000000' ? '111111' : '000000');

describe('auth', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });
  afterAll(async () => {
    await app.close();
  });

  describe('TK-01 register', () => {
    it('creates a USER account and signs in after a correct OTP', async () => {
      const client = await signUp(app);
      expect(client.session.user).toMatchObject({ phone: client.e164, role: 'USER' });
      await client.send('get', '/me').expect(200);

      const user = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { phone: client.e164 } });
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
      expect(user.termsAcceptedAt).not.toBeNull();
      expect(user.dataConsentAt).not.toBeNull();
    });

    it('sends people whose phone already has an account to sign in', async () => {
      const client = await signUp(app);
      await client.skipResendWait();
      const res = await client.requestOtp().expect(409);
      expect(res.body).toMatchObject({ code: 'PHONE_ALREADY_REGISTERED' });
    });

    it('requires both consents', async () => {
      const client = new Client(app);
      const res = await client
        .send('post', '/auth/register', {
          phone: client.phone,
          otp: '123456',
          password: PASSWORD,
          acceptTerms: true,
          acceptDataUse: false,
        })
        .expect(400);
      expect(res.body).toMatchObject({ details: [{ field: 'acceptDataUse' }] });
    });

    it('keeps one account when the same OTP is submitted many times at once', async () => {
      const client = new Client(app);
      await client.requestOtp().expect(200);
      const otp = await client.readOtp();
      const results = await Promise.all(Array.from({ length: 5 }, () => client.register(otp)));
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    });
  });

  describe('OTP', () => {
    it('is cancelled after 5 wrong attempts, even parallel ones', async () => {
      const client = new Client(app);
      await client.requestOtp().expect(200);
      const otp = await client.readOtp();
      const wrong = await Promise.all(
        Array.from({ length: 5 }, () => client.register(wrongCode(otp))),
      );
      expect(wrong.every((r) => (r.body as { code: string }).code === 'OTP_INCORRECT')).toBe(true);
      const res = await client.register(otp).expect(400);
      expect(res.body).toMatchObject({ code: 'OTP_EXPIRED' });
    });

    it('lives 5 minutes and is stored only as a hash', async () => {
      const client = new Client(app);
      await client.requestOtp().expect(200);
      const key = `otp:REGISTER:${client.e164}`;
      const ttl = await client.redis.ttl(key);
      expect(ttl).toBeGreaterThan(290);
      expect(ttl).toBeLessThanOrEqual(300);
      const stored = JSON.stringify(await client.redis.hgetall(key));
      expect(stored).not.toContain(await client.readOtp());
    });

    it('works only for the purpose it was sent for', async () => {
      const client = await signUp(app);
      await client.skipResendWait();
      await client.requestOtp('RESET_PASSWORD').expect(200);
      const res = await client.register(await client.readOtp()).expect(400);
      expect(res.body).toMatchObject({ code: 'OTP_EXPIRED' });
    });

    it('limits resending per phone', async () => {
      const client = new Client(app);
      await client.requestOtp().expect(200);
      const res = await client.requestOtp().expect(429);
      const { details } = res.body as { details: { retryAfterSeconds: number } };
      expect(details.retryAfterSeconds).toBeGreaterThan(50);

      for (let i = 0; i < 4; i++) {
        await client.skipResendWait();
        await client.requestOtp().expect(200);
      }
      await client.skipResendWait();
      await client.requestOtp().expect(429);
    });

    it('lets people reset the password right after hearing the phone is taken', async () => {
      const client = await signUp(app);
      await client.skipResendWait();
      await client.requestOtp('REGISTER').expect(409);
      await client.requestOtp('RESET_PASSWORD').expect(200);
    });

    it('limits sending per IP', async () => {
      const client = new Client(app);
      await client.redis.set(`otp-limit:ip:${client.ip}`, 30, 'EX', 3600);
      await client.requestOtp().expect(429);
    });
  });

  describe('TK-02 sign in and passwords', () => {
    it('locks sign-in for 15 minutes after 5 wrong passwords, even parallel ones', async () => {
      const client = await signUp(app);
      const wrong = await Promise.all(
        Array.from({ length: 5 }, () => client.login('sai-mat-khau')),
      );
      expect(wrong.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);

      const locked = await client.login().expect(429);
      const body = locked.body as { code: string; details: { retryAfterSeconds: number } };
      expect(body.code).toBe('LOGIN_LOCKED');
      expect(body.details.retryAfterSeconds).toBeGreaterThan(14 * 60);
    });

    it('forgets wrong attempts after a correct password', async () => {
      const client = await signUp(app);
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < 4; i++) await client.login('sai-mat-khau').expect(401);
        await client.login().expect(200);
      }
    });

    it('counts wrong passwords by phone and by email together', async () => {
      const client = await signUp(app);
      const email = `${client.e164.slice(1)}@example.com`;
      await app.get(PrismaService).user.update({ where: { phone: client.e164 }, data: { email } });
      const byEmail = (password: string) => client.send('post', '/auth/login', { email, password });
      await byEmail(PASSWORD).expect(200);
      for (let i = 0; i < 3; i++) await client.login('sai-mat-khau').expect(401);
      for (let i = 0; i < 2; i++) await byEmail('sai-mat-khau').expect(401);
      await byEmail(PASSWORD).expect(429);
      await client.login().expect(429);
    });

    it('needs a phone or an email', async () => {
      const client = new Client(app);
      await client.send('post', '/auth/login', { password: PASSWORD }).expect(400);
      await client.send('post', '/auth/login', { email: 'sai', password: PASSWORD }).expect(400);
    });

    it('answers the same for an unknown phone and a wrong password', async () => {
      const known = await signUp(app);
      const wrongPassword = await known.login('sai-mat-khau').expect(401);
      const unknownPhone = await new Client(app).login().expect(401);
      expect(unknownPhone.body).toEqual(wrongPassword.body);
    });

    it('resets the password by OTP, unlocks sign-in and ends every session', async () => {
      const client = await signUp(app);
      for (let i = 0; i < 5; i++) await client.login('sai-mat-khau').expect(401);
      await client.skipResendWait();
      await client.requestOtp('RESET_PASSWORD').expect(200);
      await client
        .send('post', '/auth/password/reset', {
          phone: client.phone,
          otp: await client.readOtp(),
          newPassword: 'mat-khau-moi',
        })
        .expect(204);

      await client.login('mat-khau-moi').expect(200);
      await client.login().expect(401);
      const { refreshToken } = client.session;
      await client.send('post', '/auth/refresh', { refreshToken }).expect(401);
    });

    it('changes the password and keeps only the new session', async () => {
      const client = await signUp(app);
      const change = (currentPassword: string) =>
        client.send('post', '/auth/password/change', {
          currentPassword,
          newPassword: 'mat-khau-moi',
        });
      await change('sai-mat-khau').expect(401);
      const { refreshToken } = (await change(PASSWORD).expect(200)).body as Session;
      await client
        .send('post', '/auth/refresh', { refreshToken: client.session.refreshToken })
        .expect(401);
      await client.send('post', '/auth/refresh', { refreshToken }).expect(200);
    });
  });

  describe('sessions', () => {
    const refresh = (client: Client, refreshToken: string) =>
      client.send('post', '/auth/refresh', { refreshToken });

    it('ends the session when one token is used twice at the same moment', async () => {
      const client = await signUp(app);
      const results = await Promise.all([
        refresh(client, client.session.refreshToken),
        refresh(client, client.session.refreshToken),
      ]);
      expect(results.map(({ status }) => status).toSorted()).toEqual([200, 401]);
      const winner = results.find(({ status }) => status === 200)?.body as Session;
      await refresh(client, winner.refreshToken).expect(401);
    });

    it('leaves no old session behind when the password changes during sign-in and refresh', async () => {
      const attempt = async () => {
        const client = await signUp(app);
        let latest = client.session.refreshToken;
        const keepRefreshing = async () => {
          for (;;) {
            const res = await refresh(client, latest);
            if (res.status !== 200) return;
            latest = (res.body as Session).refreshToken;
          }
        };
        const refreshing = keepRefreshing();
        const [change, ...logins] = await Promise.all([
          client.send('post', '/auth/password/change', {
            currentPassword: PASSWORD,
            newPassword: 'mat-khau-moi',
          }),
          ...Array.from({ length: 3 }, () => client.login()),
        ]);
        expect(change.status).toBe(200);
        for (const login of logins.filter(({ status }) => status === 200)) {
          await refresh(client, (login.body as Session).refreshToken).expect(401);
        }
        // Would never end if the old session were still alive.
        await refreshing;
        await refresh(client, (change.body as Session).refreshToken).expect(200);
      };
      for (let round = 0; round < 4; round++) {
        await Promise.all(Array.from({ length: 4 }, attempt));
      }
    });

    it('rotates the refresh token and ends the session when an old one is reused', async () => {
      const client = await signUp(app);
      const { refreshToken } = client.session;
      const next = (await refresh(client, refreshToken).expect(200)).body as Session;
      expect(next.refreshToken).not.toBe(refreshToken);

      await refresh(client, refreshToken).expect(401);
      await refresh(client, next.refreshToken).expect(401);
    });

    it('ends the session on logout', async () => {
      const client = await signUp(app);
      const { refreshToken } = client.session;
      await client.send('post', '/auth/logout', { refreshToken }).expect(204);
      await client.send('post', '/auth/refresh', { refreshToken }).expect(401);
    });

    it('rejects missing and forged access tokens', async () => {
      const client = new Client(app);
      await client.send('get', '/me').expect(401);
      const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
      client.token = `${encode({ alg: 'none' })}.${encode({ sub: 'x' })}.`;
      const res = await client.send('get', '/me').expect(401);
      expect(res.body).toMatchObject({ code: 'UNAUTHORIZED' });
    });
  });
});
