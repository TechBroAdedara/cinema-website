import type { FastifyRequest } from 'fastify';
import type { AuthenticatedUser } from '@cinema/shared-types';

export type RequestWithContext = FastifyRequest & {
  user?: AuthenticatedUser;
  requestId?: string;
  cookies?: Record<string, string | undefined>;
};
