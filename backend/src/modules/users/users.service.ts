import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma, type User } from '../../generated/prisma/client.js';
import { Role } from '../../generated/prisma/enums.js';
import { FileStorage } from '../../integrations/storage/file.storage.js';
import { detectImageExtension } from './image.js';
import { hashPassword } from './password.js';
import type { ProfileResponse, UpdateProfileDto } from './users.dto.js';

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** Locks the user until the transaction ends, so role and status cannot change meanwhile. */
export async function lockActiveUser(tx: Prisma.TransactionClient, id: string): Promise<User> {
  await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${id}::uuid FOR UPDATE`;
  const user = await tx.user.findFirst({ where: { id, status: 'ACTIVE' } });
  if (!user) {
    throw new AppException(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'Tài khoản không còn tồn tại');
  }
  return user;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorage,
  ) {}

  findActiveById(id: string): Promise<User | null> {
    return this.prisma.user.findFirst({ where: { id, status: 'ACTIVE' } });
  }

  /** Deleted accounts have no phone, so they are never found. */
  findByPhone(phone: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { phone } });
  }

  /** The caller must have verified the phone and collected both consents. */
  async register(phone: string, password: string): Promise<User> {
    const now = new Date();
    return this.create({
      phone,
      passwordHash: await hashPassword(password),
      termsAcceptedAt: now,
      dataConsentAt: now,
    });
  }

  async createAdmin(phone: string, password: string): Promise<User> {
    return this.create({ phone, passwordHash: await hashPassword(password), role: Role.ADMIN });
  }

  async setPassword(id: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }

  async updateProfile(id: string, changes: UpdateProfileDto): Promise<ProfileResponse> {
    try {
      return this.toProfile(
        await this.prisma.user.update({
          where: { id },
          data: {
            name: changes.name,
            areaId: changes.areaId,
            preferredPosition: changes.preferredPosition,
          },
        }),
      );
    } catch (error) {
      if (!isPrismaError(error, 'P2003')) throw error;
      throw new AppException(HttpStatus.BAD_REQUEST, 'AREA_NOT_FOUND', 'Khu vực không tồn tại');
    }
  }

  async setAvatar(id: string, content: Buffer): Promise<ProfileResponse> {
    const extension = detectImageExtension(content);
    if (!extension) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'UNSUPPORTED_IMAGE',
        'Chỉ nhận ảnh JPG, PNG hoặc WebP',
      );
    }
    const avatarKey = await this.storage.save('avatars', content, extension);
    const { previousKey, user } = await this.prisma.$transaction(async (tx) => {
      const { avatarKey: previousKey } = await lockActiveUser(tx, id);
      return { previousKey, user: await tx.user.update({ where: { id }, data: { avatarKey } }) };
    });
    if (previousKey) await this.storage.delete(previousKey);
    return this.toProfile(user);
  }

  /** Erases personal data but keeps the row, because past bookings still refer to it (TK-05). */
  async deleteAccount(id: string): Promise<void> {
    const avatarKey = await this.prisma.$transaction(async (tx) => {
      const user = await lockActiveUser(tx, id);
      await tx.ownerRequest.deleteMany({ where: { userId: id, status: 'PENDING' } });
      await tx.user.update({
        where: { id },
        data: {
          status: 'DELETED',
          phone: null,
          passwordHash: null,
          name: null,
          avatarKey: null,
          areaId: null,
          preferredPosition: null,
        },
      });
      return user.avatarKey;
    });
    if (avatarKey) await this.storage.delete(avatarKey);
  }

  toProfile(user: User): ProfileResponse {
    return {
      id: user.id,
      phone: user.phone ?? '',
      role: user.role,
      name: user.name,
      avatarUrl: user.avatarKey && this.storage.publicUrl(user.avatarKey),
      areaId: user.areaId,
      preferredPosition: user.preferredPosition,
    };
  }

  private async create(data: Prisma.UserUncheckedCreateInput): Promise<User> {
    try {
      return await this.prisma.user.create({ data });
    } catch (error) {
      if (!isPrismaError(error, 'P2002')) throw error;
      throw phoneTaken();
    }
  }
}

export function phoneTaken(): AppException {
  return new AppException(
    HttpStatus.CONFLICT,
    'PHONE_ALREADY_REGISTERED',
    'Số điện thoại này đã có tài khoản, vui lòng đăng nhập',
  );
}
