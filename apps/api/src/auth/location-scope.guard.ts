import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LOCATION_SCOPE_KEY, type LocationScopeSource } from '../common/location-scope.decorator';
import { PrismaService } from '../database/prisma.service';
import { resolveLocationId, type ScopeRequest } from './scope.util';

@Injectable()
export class LocationScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ScopeRequest>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Authentication is required' });
    }
    if (user.isSuperAdmin) {
      return true;
    }

    const source = this.reflector.getAllAndOverride<LocationScopeSource>(LOCATION_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const locationId = await resolveLocationId(request, this.prisma, source);
    if (!locationId) {
      return true;
    }

    if (!user.locationIds.includes(locationId)) {
      throw new ForbiddenException({
        code: 'LOCATION_FORBIDDEN',
        message: 'Location is outside your assigned scope',
      });
    }

    return true;
  }
}
