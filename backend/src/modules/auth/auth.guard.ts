import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  ALLOWED_ROLES,
  type AuthenticatedRequest,
  IS_PUBLIC,
} from '../../common/auth/auth.decorators.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { Role } from '../../generated/prisma/enums.js';
import { UsersService } from '../users/users.service.js';

/** Reads the role from the database, so a role change or deletion applies at once. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.users.findActiveById(await this.verify(request.headers.authorization));
    if (!user) throw new UnauthorizedException();
    request.user = { id: user.id, role: user.role };

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ALLOWED_ROLES, targets);
    if (roles && !roles.includes(user.role)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'ROLE_NOT_ALLOWED',
        'Loại tài khoản của bạn không dùng được chức năng này',
      );
    }
    return true;
  }

  private async verify(header: string | undefined): Promise<string> {
    const [scheme, token] = header?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      return (await this.jwt.verifyAsync<{ sub: string }>(token)).sub;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
