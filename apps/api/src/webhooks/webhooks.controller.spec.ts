import { Test } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { PrismaService } from '../database/prisma.service';
import { PaymentConfirmationService } from '../payments/payment-confirmation.service';
import { PaymentProvider } from '../payments/payment-provider';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

describe('WebhooksController', () => {
  let controller: WebhooksController;
  const prisma = {
    payment: { findFirst: jest.fn() },
    paymentEvent: { upsert: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  };
  const confirmation = { apply: jest.fn() };
  const provider = { verify: jest.fn() };
  const webhooks = { verifySignature: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [WebhooksController],
      providers: [
        { provide: WebhooksService, useValue: webhooks },
        { provide: PaymentConfirmationService, useValue: confirmation },
        { provide: PaymentProvider, useValue: provider },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    controller = module.get(WebhooksController);
  });

  const request = (body: unknown) => ({ rawBody: Buffer.from(JSON.stringify(body)), body }) as unknown as RawBodyRequest<FastifyRequest>;

  it('rejects invalid signatures', async () => {
    webhooks.verifySignature.mockReturnValue(false);
    await expect(controller.handlePaystackWebhook(request({ event: 'charge.success' }))).rejects.toThrow(UnauthorizedException);
  });

  it('ignores non-success events', async () => {
    webhooks.verifySignature.mockReturnValue(true);
    await expect(controller.handlePaystackWebhook(request({ event: 'charge.failed' }))).resolves.toEqual({ received: true });
    expect(confirmation.apply).not.toHaveBeenCalled();
  });

  it('ignores success events with missing reference', async () => {
    webhooks.verifySignature.mockReturnValue(true);
    await expect(controller.handlePaystackWebhook(request({ event: 'charge.success', data: {} }))).rejects.toThrow(BadRequestException);
  });

  it('confirms a payment and dedupes repeated events', async () => {
    webhooks.verifySignature.mockReturnValue(true);
    prisma.payment.findFirst.mockResolvedValue({ id: 'p-1' });
    prisma.paymentEvent.upsert.mockResolvedValue({ id: 'e-1', status: 'RECEIVED' });
    provider.verify.mockResolvedValue({ reference: 'pay-1', amountMinor: 5000, currency: 'NGN', status: 'SUCCESS' });
    confirmation.apply.mockResolvedValue({ status: 'SUCCESS' });

    const payload = { id: 42, event: 'charge.success', data: { reference: 'pay-1' } };
    await expect(controller.handlePaystackWebhook(request(payload))).resolves.toEqual({ received: true });
    expect(confirmation.apply).toHaveBeenCalledTimes(1);
    expect(prisma.paymentEvent.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PROCESSED' }) }));

    prisma.paymentEvent.upsert.mockResolvedValue({ id: 'e-1', status: 'PROCESSED' });
    await expect(controller.handlePaystackWebhook(request(payload))).resolves.toEqual({ received: true });
    expect(confirmation.apply).toHaveBeenCalledTimes(1);
  });

  it('returns 500 and marks the event failed when confirmation throws', async () => {
    webhooks.verifySignature.mockReturnValue(true);
    prisma.payment.findFirst.mockResolvedValue({ id: 'p-1' });
    prisma.paymentEvent.upsert.mockResolvedValue({ id: 'e-1', status: 'RECEIVED' });
    provider.verify.mockRejectedValue(new Error('provider down'));

    await expect(controller.handlePaystackWebhook(request({ id: 1, event: 'charge.success', data: { reference: 'pay-1' } })))
      .rejects.toMatchObject({ status: 500 });
    expect(prisma.paymentEvent.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'FAILED' } }));
  });
});
