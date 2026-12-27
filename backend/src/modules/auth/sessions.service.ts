import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppException } from '../../common/errors/app.exception.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { lockUser } from '../users/users.service.js';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Every change that ends sessions locks the user first. Otherwise a refresh running at the same
 * time could create a token that the change does not see, and the session would live on.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async open(
    tx: Prisma.TransactionClient,
    userId: string,
    familyId: string = randomUUID(),
  ): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await tx.refreshToken.create({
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

    const tokens = await this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, token.userId);
      // Only one caller can spend the token. A second use means it may have been stolen.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: token.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) await this.revoke(tx, { familyId: token.familyId });
      // Throwing here would undo the revocation.
      return user && count > 0 ? this.open(tx, user.id, token.familyId) : null;
    });
    if (!tokens) throw this.expired();
    return tokens;
  }

  async close(refreshToken: string): Promise<void> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(refreshToken) },
    });
    if (!token) return;
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, token.userId);
      await this.revoke(tx, { familyId: token.familyId });
    });
  }

  /** The caller must have locked the user. */
  async closeAll(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await this.revoke(tx, { userId });
  }

  private async revoke(
    tx: Prisma.TransactionClient,
    where: { familyId: string } | { userId: string },
  ): Promise<void> {
    await tx.refreshToken.updateMany({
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
