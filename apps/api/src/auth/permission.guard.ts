import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LOCATION_SCOPE_KEY, type LocationScopeSource } from '../common/location-scope.decorator';
import { PERMISSIONS_KEY } from '../common/permissions.decorator';
import { PrismaService } from '../database/prisma.service';
import { resolveLocationId, type ScopeRequest } from './scope.util';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<ScopeRequest>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Authentication is required' });
    }

    const source = this.reflector.getAllAndOverride<LocationScopeSource>(LOCATION_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const locationId = await resolveLocationId(request, this.prisma, source);

    for (const permission of required) {
      if (locationId) {
        const denied = user.locationDeniedPermissions[locationId] ?? [];
        if (denied.includes(permission)) {
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message: `Permission ${permission} is denied at this location`,
          });
        }
        const granted = user.locationPermissions[locationId] ?? [];
        if (user.permissions.includes(permission) || granted.includes(permission)) {
          continue;
        }
      } else if (user.permissions.includes(permission)) {
        continue;
      }

      throw new ForbiddenException({ code: 'FORBIDDEN', message: `Missing permission ${permission}` });
    }

    return true;
  }
}
