import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppException } from '../../common/errors/app.exception.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import { UsersService } from '../users/users.service.js';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async open(userId: string, familyId: string = randomUUID()): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: this.hash(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    return { accessToken: await this.jwt.signAsync({ sub: userId }), refreshToken };
  }

  async rotate(refreshToken: string): Promise<Tokens> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(refreshToken) },
    });
    if (!token || token.expiresAt <= new Date()) throw this.expired();

    // Only one caller can spend the token. A second use means it may have been stolen.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id: token.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) {
      await this.revoke({ familyId: token.familyId });
      throw this.expired();
    }
    if (!(await this.users.findActiveById(token.userId))) throw this.expired();
    return this.open(token.userId, token.familyId);
  }

  async close(refreshToken: string): Promise<void> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(refreshToken) },
    });
    if (token) await this.revoke({ familyId: token.familyId });
  }

  async closeAll(userId: string): Promise<void> {
    await this.revoke({ userId });
  }

  private async revoke(where: { familyId: string } | { userId: string }): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { ...where, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private hash(token: string): string {
    return createHmac('sha256', this.env.JWT_REFRESH_SECRET).update(token).digest('hex');
  }

  private expired(): AppException {
    return new AppException(
      HttpStatus.UNAUTHORIZED,
      'SESSION_EXPIRED',
      'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
    );
  }
}
