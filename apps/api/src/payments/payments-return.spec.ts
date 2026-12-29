import { PaymentsService } from './payments.service';

describe('payment return confirmation', () => {
  const booking = { id: 'booking-id', reference: 'BOOK-1', status: 'PENDING_PAYMENT' };
  const payment = { reference: 'pay-1', status: 'PENDING', checkoutUrl: 'https://checkout.example' };
  const tx = {
    booking: { findUniqueOrThrow: jest.fn() },
    payment: { findFirst: jest.fn() },
    concessionPickup: { findUnique: jest.fn() },
  };
  const prisma = {
    payment: { findFirst: jest.fn() },
    $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
  };
  const provider = { verify: jest.fn() };
  const confirmation = { apply: jest.fn() };
  const service = new PaymentsService(prisma as never, {} as never, provider as never,
    {} as never, {} as never, confirmation as never);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(service, 'ownedBooking').mockResolvedValue(booking as never);
    prisma.payment.findFirst.mockResolvedValue(payment);
    tx.booking.findUniqueOrThrow.mockResolvedValue(booking);
    tx.payment.findFirst.mockResolvedValue(payment);
  });
  afterEach(() => jest.restoreAllMocks());

  it('keeps waiting while the provider is pending', async () => {
    provider.verify.mockResolvedValue({ status: 'PENDING' });
    expect(await service.confirmReturn('BOOK-1')).toMatchObject({ confirmation: 'PENDING', status: 'PENDING' });
    expect(confirmation.apply).not.toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'RepeatableRead' });
  });

  it('returns the fresh confirmed snapshot after verification', async () => {
    provider.verify.mockResolvedValue({ status: 'SUCCESS' });
    tx.booking.findUniqueOrThrow.mockResolvedValue({ ...booking, status: 'CONFIRMED' });
    tx.payment.findFirst.mockResolvedValue({ status: 'SUCCESS' });
    tx.concessionPickup.findUnique.mockResolvedValue(null);
    expect(await service.confirmReturn('BOOK-1')).toMatchObject({ confirmation: 'CONFIRMED', status: 'SUCCESS' });
    expect(confirmation.apply).toHaveBeenCalledWith({ status: 'SUCCESS' });
  });
});
