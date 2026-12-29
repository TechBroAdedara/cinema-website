import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../database/prisma.service';
import type { EmailService } from '../notifications/email.service';
import type { TicketTokenService } from '../tickets/ticket-token.service';
import { NotificationOutboxService } from './notification-outbox.service';

it('retries a failed confirmation email with the same delivery key', async () => {
  const event = { id: 'event', aggregateId: 'booking', attempts: 1 };
  const update = jest.fn().mockResolvedValue({});
  const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: event.id }]),
    outboxEvent: { update: jest.fn().mockResolvedValue(event) } };
  const prisma = {
    $transaction: (arg: unknown) => typeof arg === 'function' ? arg(tx) : Promise.all(arg as Promise<unknown>[]),
    booking: { findUniqueOrThrow: jest.fn().mockResolvedValue({
      reference: 'HC-TEST', status: 'CONFIRMED', firstName: 'Ada', email: 'ada@example.com', quantity: 1, totalMinor: 5000, currency: 'NGN',
      seats: [], tickets: [], lines: [{ kind: 'CONCESSION', name: 'Popcorn', quantity: 2 }],
      concessionPickup: { reference: 'HP-TEST' },
      showtime: { movie: { title: 'Film' }, location: { name: 'Lagos', timezone: 'Africa/Lagos' },
        screen: { name: 'Screen 1' }, startsAt: new Date() },
    }) },
    notification: { upsert: jest.fn().mockResolvedValue({}) }, outboxEvent: { update },
  } as unknown as PrismaService;
  const send = jest.fn().mockRejectedValueOnce(new Error('Temporary failure')).mockResolvedValueOnce({ id: 'mail' });
  const service = new NotificationOutboxService(prisma, { getOrThrow: () => 'http://localhost:4001' } as unknown as ConfigService,
    { send } as unknown as EmailService, {} as TicketTokenService);
  await service.runOnce();
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }));
  await service.runOnce();
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls.map(([message]) => message.idempotencyKey)).toEqual(['event', 'event']);
  expect(send.mock.calls[1][0].text).toContain('HP-TEST');
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'PUBLISHED' }) }));
});
