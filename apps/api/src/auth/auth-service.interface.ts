import type { AuthenticatedUser, AuthTokens } from '@cinema/shared-types';

export interface RequestMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface RegisterResult {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
}

export interface AuthService {
  register(input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }): Promise<RegisterResult>;
  login(
    input: { email: string; password: string },
    metadata: RequestMetadata,
  ): Promise<AuthTokens>;
  refresh(rawToken: string, metadata: RequestMetadata): Promise<AuthTokens>;
  logout(rawToken: string): Promise<void>;
  forgotPassword(email: string): Promise<void>;
  resetPassword(token: string, password: string): Promise<void>;
  getPrincipal(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  }): Promise<AuthenticatedUser>;
}
