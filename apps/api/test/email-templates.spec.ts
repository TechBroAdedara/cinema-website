import type { ConfigService } from '@nestjs/config';
import { EmailService } from '../src/notifications/email.service';
import {
  bookingConfirmationEmail,
  escapeHtml,
  passwordResetEmail,
  verificationCodeEmail,
  type ConfirmationBooking,
  type ConfirmationTicket,
} from '../src/notifications/email-templates';
import { ticketQrMatrix, ticketQrPng } from '../src/notifications/ticket-qr';

const booking: ConfirmationBooking = {
  reference: 'HC-BOOK-123',
  firstName: 'Ada',
  quantity: 2,
  totalMinor: 15_000,
  currency: 'NGN',
  movieTitle: 'Midnight in Lagos',
  locationName: 'Heritage Lagos',
  locationTimezone: 'Africa/Lagos',
  screenName: 'Screen 1',
  startsAt: '2026-12-29T19:00:00.000Z',
};

const tickets: ConfirmationTicket[] = [
  { reference: 'HT-AAA', qrToken: 'nonce1abcdefgh.mac12345678', seat: { rowLabel: 'A', seatNumber: '4', category: 'STANDARD' } },
  { reference: 'HT-BBB', qrToken: 'nonce2abcdefgh.mac87654321', seat: null },
];

describe('email templates', () => {
  it('escapes untrusted values in HTML', () => {
    expect(escapeHtml('<script>"x" & \'y\'</script>')).toBe(
      '&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;',
    );
  });

  it('renders the verification code with a CTA button and plain-text fallback', () => {
    const content = verificationCodeEmail({
      code: '123456',
      registerUrl: 'https://web.test/auth/register?email=a%40b.com',
      siteUrl: 'https://web.test',
    });
    expect(content.subject).toContain('Verify');
    expect(content.html).toContain('123456');
    expect(content.html).toContain('Create your account &rarr;');
    expect(content.html).toContain('href="https://web.test/auth/register?email=a%40b.com"');
    expect(content.html).toContain('HERITAGE CINEMA');
    expect(content.text).toContain('123456');
  });

  it('renders the password reset link with a CTA button and plain-text fallback', () => {
    const content = passwordResetEmail({
      resetUrl: 'https://web.test/auth/reset-password?token=abc%2Bdef',
      siteUrl: 'https://web.test',
    });
    expect(content.subject).toContain('Reset');
    expect(content.html).toContain('Choose a new password &rarr;');
    expect(content.html).toContain('href="https://web.test/auth/reset-password?token=abc%2Bdef"');
    expect(content.html).toContain('24 hours');
    expect(content.text).toContain('https://web.test/auth/reset-password?token=abc%2Bdef');
  });

  it('renders booking summary, one ticket card with inline QR per ticket, and a CTA', () => {
    const content = bookingConfirmationEmail({
      booking,
      tickets,
      ticketsUrl: 'https://web.test/tickets?booking=HC-BOOK-123',
      siteUrl: 'https://web.test',
    });
    expect(content.subject).toContain('HC-BOOK-123');
    expect(content.html).toContain('Midnight in Lagos');
    expect(content.html).toContain('₦150.00');
    expect(content.html).toContain('Row A · Seat 4');
    expect(content.html).toContain('src="cid:ticket-qr-1"');
    expect(content.html).toContain('src="cid:ticket-qr-2"');
    expect(content.html).toContain('View your tickets &rarr;');
    expect(content.text).toContain('HT-AAA');
    expect(content.text).toContain('HT-BBB');
    expect(content.attachments).toHaveLength(2);
    expect(content.attachments?.[0]).toMatchObject({
      filename: 'ticket-1-qr.png',
      content_type: 'image/png',
      content_id: 'ticket-qr-1',
    });
    const png = Buffer.from(content.attachments![0].content, 'base64');
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.toString('ascii', 12, 16)).toBe('IHDR');
    expect(png.readUInt32BE(16)).toBe(198);
    expect(png.readUInt32BE(20)).toBe(198);
    expect(png.toString('ascii', png.length - 8, png.length - 4)).toBe('IEND');
  });

  it('escapes movie titles and supports bookings with no assigned seats', () => {
    const content = bookingConfirmationEmail({
      booking: { ...booking, movieTitle: '<img src=x onerror=alert(1)>' },
      tickets: [{ reference: 'HT-CCC', qrToken: null }],
      ticketsUrl: 'https://web.test/tickets',
      siteUrl: 'https://web.test',
    });
    expect(content.html).not.toContain('<img src=x');
    expect(content.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(content.html).toContain('General admission');
    expect(content.attachments).toHaveLength(1);
  });
});

describe('ticketQrPng', () => {
  it('encodes the signed token into a scannable 198x198 PNG with valid chunk CRCs', () => {
    const value = 'nonce1abcdefgh.mac12345678';
    const matrix = ticketQrMatrix(value);
    expect(matrix).toHaveLength(25);
    const png = ticketQrPng(value);
    const ihdr = png.subarray(8, 33);
    expect(ihdr.toString('ascii', 4, 8)).toBe('IHDR');
    const crc = crc32(ihdr.subarray(4, 21));
    expect(ihdr.readUInt32BE(21)).toBe(crc);
  });
});

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

describe('EmailService', () => {
  it('sends HTML, text and inline attachments through Resend with idempotency key', async () => {
    const config = {
      get: jest.fn().mockImplementation((key: string) =>
        key === 'notifications.emailApiKey' ? 're_test_key' : 'admin@sender.test',
      ),
    } as unknown as ConfigService;
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'email-1' }), { status: 200 }),
    );
    try {
      const service = new EmailService(config);
      const result = await service.send({
        to: 'guest@example.com',
        subject: 'Hello',
        html: '<p>Hi</p>',
        text: 'Hi',
        attachments: [{ filename: 'qr.png', content: 'AAAA', content_type: 'image/png', content_id: 'ticket-qr-1' }],
        idempotencyKey: 'event-1',
      });
      expect(result.id).toBe('email-1');
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.resend.com/emails',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer re_test_key',
            'Idempotency-Key': 'event-1',
          }),
        }),
      );
      const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
      expect(body).toEqual({
        from: 'admin@sender.test',
        to: ['guest@example.com'],
        subject: 'Hello',
        html: '<p>Hi</p>',
        text: 'Hi',
        attachments: [{ filename: 'qr.png', content: 'AAAA', content_type: 'image/png', content_id: 'ticket-qr-1' }],
      });
    } finally {
      fetchMock.mockRestore();
    }
  });
});
