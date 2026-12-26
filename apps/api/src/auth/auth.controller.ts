import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  emailVerificationRequestSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@cinema/validation';
import type { AuthenticatedUser } from '@cinema/shared-types';
import type { FastifyReply } from 'fastify';
import { CurrentUser } from '../common/current-user.decorator';
import type { RequestWithContext } from '../common/request-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { clearAuthCookies, setAuthCookies } from './auth-cookies';
import { AuthService } from './auth.service';
import {
  EmailVerificationRequestDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './auth.dto';
import { JwtAuthGuard, REFRESH_COOKIE } from './jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('email-verification/request')
  @ApiOperation({ summary: 'Request a 6-digit code to verify an email before registration' })
  @ApiBody({ type: EmailVerificationRequestDto })
  async requestEmailVerification(
    @Body(new ZodValidationPipe(emailVerificationRequestSchema)) body: EmailVerificationRequestDto,
  ) {
    return this.authService.requestEmailVerification(body.email);
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a verified customer account and link existing guest bookings' })
  @ApiBody({ type: RegisterDto })
  async register(@Body(new ZodValidationPipe(registerSchema)) body: RegisterDto) {
    return this.authService.register(body);
  }

  @Post('login')
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @ApiBody({ type: LoginDto })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Req() request: RequestWithContext,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const tokens = await this.authService.login(body, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });
    setAuthCookies(reply, tokens, this.config);
    return tokens;
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(
    @Req() request: RequestWithContext,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const rawToken = request.cookies?.[REFRESH_COOKIE];
    if (!rawToken) {
      throw new UnauthorizedException({ code: 'REFRESH_TOKEN_REQUIRED', message: 'Refresh token is required' });
    }
    const tokens = await this.authService.refresh(rawToken, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });
    setAuthCookies(reply, tokens, this.config);
    return tokens;
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke refresh token and clear auth cookies' })
  async logout(
    @Req() request: RequestWithContext,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.authService.logout(request.cookies?.[REFRESH_COOKIE] ?? '');
    clearAuthCookies(reply, this.config);
    return { message: 'Logged out' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated principal' })
  async me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Post('forgot-password')
  @ApiOperation({ summary: 'Request a password reset' })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(@Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordDto) {
    await this.authService.forgotPassword(body.email);
    return { message: 'If the account exists, a reset link has been sent' };
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset a password using a valid token' })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto) {
    await this.authService.resetPassword(body.token, body.password);
    return { message: 'Password updated' };
  }
}
