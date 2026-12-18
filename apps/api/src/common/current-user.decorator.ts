import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedUser } from '@cinema/shared-types';
import type { RequestWithContext } from './request-context';

export const CurrentUser = createParamDecorator((optional: boolean, context: ExecutionContext): AuthenticatedUser | undefined => {
  const request = context.switchToHttp().getRequest<RequestWithContext>();
  if (!request.user) {
    if (optional) return undefined;
    throw new UnauthorizedException();
  }
  return request.user;
});
