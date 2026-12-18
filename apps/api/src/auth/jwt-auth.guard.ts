import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import type { RequestWithContext } from '../common/request-context';
import { PrismaService } from '../database/prisma.service';
import { AuthService } from './auth.service';

export const ACCESS_COOKIE = 'hc_access';
export const REFRESH_COOKIE = 'hc_refresh';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const bearer = this.bearerToken(request.headers.authorization);
    const token = request.cookies?.[ACCESS_COOKIE] ?? bearer;

    if (!token) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Authentication required' });
    }

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, this.config.getOrThrow<string>('auth.accessSecret'), {
        issuer: 'heritage-cinema-api',
        audience: 'heritage-cinema-web',
      }) as jwt.JwtPayload;
    } catch {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Access token is invalid or expired' });
    }

    if (typeof payload.sub !== 'string') {
      throw new UnauthorizedException({ code: 'INVALID_TOKEN', message: 'Access token is invalid' });
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      throw new UnauthorizedException({ code: 'USER_INACTIVE', message: 'User account is not active' });
    }

    request.user = await this.authService.getPrincipal(user);
    return true;
  }

  protected bearerToken(header: string | undefined): string | undefined {
    if (!header?.startsWith('Bearer ')) {
      return undefined;
    }
    return header.slice(7).trim();
  }
}

@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    if (!request.cookies?.[ACCESS_COOKIE] && !this.bearerToken(request.headers.authorization)) {
      return true;
    }
    return super.canActivate(context);
  }
}
