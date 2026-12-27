import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma, User } from '../../generated/prisma/client.js';
import { RedisService } from '../../redis/redis.service.js';
import { hashPassword, verifyPassword } from '../users/password.js';
import { lockActiveUser, phoneTaken, UsersService } from '../users/users.service.js';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  SessionResponse,
} from './auth.dto.js';
import { OtpPurpose, OtpService } from './otp.service.js';
import { SessionsService, type Tokens } from './sessions.service.js';

const MAX_WRONG_PASSWORDS = 5;
const LOCK_SECONDS = 15 * 60;

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly otp: OtpService,
    private readonly sessions: SessionsService,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  async requestOtp({ phone, purpose }: RequestOtpDto, ip: string): Promise<void> {
    await this.otp.assertIpCanAsk(ip);
    const user = await this.users.findByPhone(phone);
    if (purpose === OtpPurpose.REGISTER && user) throw phoneTaken();
    if (purpose === OtpPurpose.RESET_PASSWORD && !user) throw this.accountNotFound();
    await this.otp.send(phone, purpose);
  }

  async register(dto: RegisterDto): Promise<SessionResponse> {
    await this.otp.consume(dto.phone, OtpPurpose.REGISTER, dto.otp);
    const user = await this.users.register(dto.phone, dto.password);
    const tokens = await this.sessions.open(this.prisma, user.id);
    return { ...tokens, user: this.users.toProfile(user) };
  }

  /** Phone and email share one attempt counter, so using both does not double the guesses. */
  async login({ phone = '', email, password }: LoginDto): Promise<SessionResponse> {
    const user = await (email ? this.users.findByEmail(email) : this.users.findByPhone(phone));
    const account = user?.phone ?? email ?? phone;
    await this.checkPassword(account, user?.passwordHash ?? null, password);
    if (!user) throw this.accountNotFound();
    const tokens = await this.prisma.$transaction(async (tx) => {
      await this.lockVerified(tx, user);
      return this.sessions.open(tx, user.id);
    });
    return { ...tokens, user: this.users.toProfile(user) };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    await this.otp.consume(dto.phone, OtpPurpose.RESET_PASSWORD, dto.otp);
    const user = await this.users.findByPhone(dto.phone);
    if (!user) throw this.accountNotFound();
    const passwordHash = await hashPassword(dto.newPassword);
    await this.prisma.$transaction(async (tx) => {
      await lockActiveUser(tx, user.id);
      await this.users.setPassword(tx, user.id, passwordHash);
      await this.sessions.closeAll(tx, user.id);
    });
    await this.redis.client.del(this.attemptsKey(dto.phone));
  }

  /** Signs out every other device and returns a new session for this one. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<Tokens> {
    const user = await this.users.findActiveById(userId);
    if (!user?.phone) throw this.accountNotFound();
    await this.checkPassword(user.phone, user.passwordHash, dto.currentPassword);
    const passwordHash = await hashPassword(dto.newPassword);
    return this.prisma.$transaction(async (tx) => {
      await this.lockVerified(tx, user);
      await this.users.setPassword(tx, userId, passwordHash);
      await this.sessions.closeAll(tx, userId);
      return this.sessions.open(tx, userId);
    });
  }

  /** Fails when the password was changed after the caller checked the old one. */
  private async lockVerified(tx: Prisma.TransactionClient, checked: User): Promise<void> {
    const { passwordHash } = await lockActiveUser(tx, checked.id);
    if (passwordHash !== checked.passwordHash) throw this.invalidCredentials();
  }

  /** Counts the attempt before checking, so parallel guesses cannot pass the limit (TK-02). */
  private async checkPassword(
    account: string,
    hash: string | null,
    password: string,
  ): Promise<void> {
    const key = this.attemptsKey(account);
    const { count, ttlSeconds } = await this.redis.hit(key, LOCK_SECONDS, MAX_WRONG_PASSWORDS);
    if (count > MAX_WRONG_PASSWORDS) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        'LOGIN_LOCKED',
        'Bạn nhập sai mật khẩu quá nhiều lần, vui lòng chờ rồi thử lại',
        { retryAfterSeconds: ttlSeconds },
      );
    }
    if (!(await verifyPassword(hash, password))) throw this.invalidCredentials();
    await this.redis.client.del(key);
  }

  private attemptsKey(account: string): string {
    return `login-attempts:${account}`;
  }

  private invalidCredentials(): AppException {
    return new AppException(
      HttpStatus.UNAUTHORIZED,
      'INVALID_CREDENTIALS',
      'Tài khoản hoặc mật khẩu không đúng',
    );
  }

  private accountNotFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'ACCOUNT_NOT_FOUND',
      'Số điện thoại này chưa có tài khoản',
    );
  }
}
