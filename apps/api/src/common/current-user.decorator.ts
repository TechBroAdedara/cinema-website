import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthenticatedUser } from '@cinema/shared-types';
import type { RequestWithContext } from './request-context';

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthenticatedUser => {
  const request = context.switchToHttp().getRequest<RequestWithContext>();
  if (!request.user) {
    throw new UnauthorizedException();
  }
  return request.user;
});
