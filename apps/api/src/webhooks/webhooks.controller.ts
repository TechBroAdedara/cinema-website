
import {
  BadRequestException,
  ConflictException,
  Controller,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { PrismaService } from '../database/prisma.service';
import { PaymentConfirmationService } from '../payments/payment-confirmation.service';
import { PaymentProvider } from '../payments/payment-provider';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly confirmation: PaymentConfirmationService,
    private readonly provider: PaymentProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Post('paystack')
  @HttpCode(HttpStatus.OK)
  async handlePaystackWebhook(
    @Req() req: RawBodyRequest<FastifyRequest>,
    @Headers('paystack-signature') signature?: string,
    @Headers('x-paystack-signature') legacySignature?: string,
  ) {
    const rawBody = req.rawBody;
    if (!rawBody) throw new HttpException('Raw request body unavailable', HttpStatus.INTERNAL_SERVER_ERROR);
    if (!this.webhooksService.verifySignature(rawBody, signature, legacySignature)) {
      throw new UnauthorizedException('Invalid Paystack signature');
    }

    const event = req.body as {
      id?: string | number;
      event?: string;
      data?: { id?: string | number; reference?: unknown };
    };
    if (event.event !== 'charge.success') return { received: true };

    const reference = typeof event.data?.reference === 'string' ? event.data.reference.trim() : '';
    if (!reference) throw new BadRequestException('Missing payment reference');

    const payment = await this.prisma.payment.findFirst({ where: { provider: 'PAYSTACK', reference } });
    if (!payment) {
      this.logger.warn(`Paystack webhook for unknown payment: ${reference}`);
      return { received: true };
    }
    if (payment.status === 'SUCCESS' || payment.status === 'REFUNDED') return { received: true };

    const eventKey = `paystack:${event.data?.id ?? event.id ?? reference}:charge.success`;
    const record = await this.prisma.paymentEvent.upsert({
      where: { eventKey },
      create: { paymentId: payment.id, eventKey, eventType: 'webhook.charge.success', status: 'RECEIVED' },
      update: {},
      select: { id: true, status: true },
    });
    if (record.status === 'PROCESSED' || record.status === 'IGNORED') return { received: true };

    try {
      const verifiedPayment = await this.provider.verify(reference);
      if (verifiedPayment.reference !== reference) throw new ConflictException('Provider reference mismatch');
      const result = await this.confirmation.apply(verifiedPayment);
      await this.prisma.paymentEvent.update({
        where: { id: record.id },
        data: { status: result.status === 'PENDING' ? 'RECEIVED' : result.status === 'SUCCESS' ? 'PROCESSED' : 'IGNORED', processedAt: result.status === 'PENDING' ? null : new Date() },
      });
      return { received: true };
    } catch (error) {
      await this.prisma.paymentEvent.updateMany({ where: { id: record.id, status: 'RECEIVED' }, data: { status: 'FAILED' } });
      this.logger.error(`Payment confirmation failed: ${reference}`, error instanceof Error ? error.stack : String(error));
      throw new HttpException('Payment confirmation failed', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
