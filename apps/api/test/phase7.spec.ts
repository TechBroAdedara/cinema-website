import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../src/database/prisma.service';
import { PaymentConfirmationService } from '../src/payments/payment-confirmation.service';
import { TicketsService } from '../src/tickets/tickets.service';
import { TicketTokenService } from '../src/tickets/ticket-token.service';
import { NotificationOutboxService } from '../src/payments/notification-outbox.service';
import type { ConfigService } from '@nestjs/config';
import type { EmailService } from '../src/notifications/email.service';

const tokenConfig = { get: () => undefined, getOrThrow: () => 'test_ticket_qr_secret_1234567890' } as unknown as ConfigService;
const tokenService = new TicketTokenService(tokenConfig);

function paymentFixture(expired = false) {
  const payment = { id: 'payment', bookingId: 'booking', reference: 'pay-1', amountMinor: 5000, currency: 'NGN', status: 'PENDING' };
  const booking = {
    id: 'booking', status: 'PENDING_PAYMENT', holdId: 'hold', expiresAt: new Date(Date.now() + (expired ? -1000 : 60_000)),
    hold: { seatIds: ['seat'] }, seats: [{ id: 'booking-seat' }],
  };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    payment: {
      findUnique: jest.fn().mockResolvedValue(payment),
      findUniqueOrThrow: jest.fn().mockResolvedValue(payment),
      update: jest.fn(async ({ data }: { data: { status: string } }) => { payment.status = data.status; return payment; }),
    },
    paymentEvent: { upsert: jest.fn().mockResolvedValue({}) },
    booking: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(booking),
      update: jest.fn(async () => { booking.status = 'CONFIRMED'; return booking; }),
    },
    screeningSeat: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    bookingSeat: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    ticket: { create: jest.fn().mockResolvedValue({}) },
    bookingLine: { count: jest.fn().mockResolvedValue(0) },
    concessionPickup: { create: jest.fn().mockResolvedValue({}) },
    outboxEvent: { create: jest.fn().mockResolvedValue({}), findFirst: jest.fn().mockResolvedValue(null) },
  };
  const prisma = { $transaction: (fn: (arg: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
  return { tx, prisma, service: new PaymentConfirmationService(prisma, tokenService) };
}

describe('Phase 7 payment confirmation', () => {
  const result = { reference: 'pay-1', amountMinor: 5000, currency: 'NGN', status: 'SUCCESS' as const };
  it('creates tickets and notification once on repeated confirmation', async () => {
    const { service, tx } = paymentFixture();
    await service.apply(result);
    await service.apply(result);
    expect(tx.ticket.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
    expect(tx.screeningSeat.updateMany).toHaveBeenCalledTimes(1);
  });
  it('ignores an older failure after success', async () => {
    const { service, tx } = paymentFixture();
    await service.apply(result);
    await service.apply({ ...result, status: 'FAILED' });
    expect(tx.payment.update).toHaveBeenCalledTimes(1);
  });
  it('queues review for a late payment without issuing tickets', async () => {
    const { service, tx } = paymentFixture(true);
    expect(await service.apply(result)).toMatchObject({ confirmation: 'REVIEW_REQUIRED' });
    expect(tx.ticket.create).not.toHaveBeenCalled();
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });
  it('rejects mismatched amounts', async () => {
    const { service, tx } = paymentFixture();
    await expect(service.apply({ ...result, amountMinor: 1 })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.ticket.create).not.toHaveBeenCalled();
  });
  it('issues one concession pickup reference with a confirmed cart booking', async () => {
    const { service, tx } = paymentFixture();
    tx.booking.findUniqueOrThrow.mockResolvedValue({
      id: 'booking', status: 'PENDING_PAYMENT', holdId: null, quantity: 2,
      expiresAt: new Date(Date.now() + 60_000), hold: { seatIds: [] }, seats: [],
    } as never);
    tx.bookingLine.count.mockResolvedValue(2);
    await service.apply(result);
    await service.apply(result);
    expect(tx.ticket.create).toHaveBeenCalledTimes(2);
    expect(tx.concessionPickup.create).toHaveBeenCalledTimes(1);
    expect(tx.outboxEvent.create).toHaveBeenCalledTimes(1);
  });
});

it('rejects a ticket that was already used', async () => {
  const tx = {
    ticket: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ticket' }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const prisma = { $transaction: (fn: (arg: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
  await expect(new TicketsService(prisma, tokenService).use('HT-1', 'location')).rejects.toBeInstanceOf(ConflictException);
});

it('verifies a signed QR token before marking a ticket used', async () => {
  const nonce = tokenService.newNonce();
  const token = tokenService.issue(nonce);
  const tx = {
    ticket: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ticket' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'ticket', status: 'USED' }),
    },
  };
  const prisma = { $transaction: (fn: (arg: typeof tx) => unknown) => fn(tx) } as unknown as PrismaService;
  const service = new TicketsService(prisma, tokenService);
  await expect(service.use(token, 'location')).resolves.toMatchObject({ status: 'USED' });
  expect(tx.ticket.findFirst).toHaveBeenCalledWith({ where: { tokenNonce: nonce, booking: { showtime: { locationId: 'location' } } } });
  await expect(service.use(`${nonce}.AAAAAAAAAAA`, 'location')).rejects.toBeInstanceOf(UnauthorizedException);
  expect(tx.ticket.findFirst).toHaveBeenCalledTimes(1);
});

it('schedules a notification retry after delivery fails', async () => {
  const update = jest.fn().mockResolvedValue({});
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'event' }]),
    outboxEvent: { update: jest.fn().mockResolvedValue({ id: 'event', aggregateId: 'booking', attempts: 1 }) },
  };
  const prisma = {
    $transaction: (fn: (arg: typeof tx) => unknown) => fn(tx),
    booking: { findUniqueOrThrow: jest.fn().mockResolvedValue({ reference: 'HC-1', email: 'guest@example.com' }) },
    outboxEvent: { update },
  } as unknown as PrismaService;
  const config = { getOrThrow: jest.fn().mockReturnValue('test') } as unknown as ConfigService;
  const previous = process.env.EMAIL_FROM;
  process.env.EMAIL_FROM = 'test@example.com';
  const fetchMock = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Unavailable'));
  try {
    const email = { send: jest.fn().mockRejectedValue(new Error('Unavailable')) } as unknown as EmailService;
    const tokens = { issue: jest.fn().mockReturnValue('nonce.mac12345678') } as unknown as TicketTokenService;
    await new NotificationOutboxService(prisma, config, email, tokens).runOnce();
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED', nextAttemptAt: expect.any(Date) }) }));
  } finally {
    fetchMock.mockRestore();
    if (previous === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = previous;
  }
});
