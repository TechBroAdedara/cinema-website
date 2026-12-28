import type { AuthenticatedUser } from '@cinema/shared-types';
import { Body, Controller, Delete, Get, Headers, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CartsService } from './carts.service';
import { checkoutCartSchema, createCartSchema, updateCartSchema, type CheckoutCartInput, type CreateCartInput, type UpdateCartInput } from './carts.validation';

@Controller('public/carts')
@UseGuards(OptionalJwtAuthGuard)
export class CartsController {
  constructor(private readonly carts: CartsService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createCartSchema)) body: CreateCartInput,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.create(body, user);
  }

  @Get(':id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-guest-token') token?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.get(id, token, user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCartSchema)) body: UpdateCartInput,
    @Headers('x-guest-token') token?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.update(id, body, token, user);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-guest-token') token?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.remove(id, token, user);
  }

  @Post(':id/quote')
  quote(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('x-guest-token') token?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.get(id, token, user);
  }

  @Post(':id/checkout')
  checkout(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(checkoutCartSchema)) body: CheckoutCartInput,
    @Headers('idempotency-key') key?: string,
    @Headers('x-guest-token') token?: string,
    @CurrentUser(true) user?: AuthenticatedUser,
  ) {
    return this.carts.checkout(id, body, key, token, user);
  }
}
