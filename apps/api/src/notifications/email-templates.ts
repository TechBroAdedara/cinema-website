import type { EmailAttachment } from './email.service';
import { ticketQrPng } from './ticket-qr';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
}

export interface EmailCta {
  label: string;
  url: string;
}

const COLORS = {
  bg: '#08090c',
  surface: '#12141a',
  raised: '#191c24',
  border: '#2a2e39',
  text: '#f6f6f7',
  muted: '#a7abb8',
  accent: '#d4af37',
};

const serif = "Georgia, 'Times New Roman', serif";
const sans = 'Arial, Helvetica, sans-serif';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

export function formatShowtime(value: Date | string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-NG', {
      dateStyle: 'full',
      timeStyle: 'short',
      timeZone: timezone,
    }).format(new Date(value));
  } catch {
    return new Date(value).toUTCString();
  }
}

interface LayoutOptions {
  preheader: string;
  heading: string;
  intro: string;
  bodyHtml: string;
  cta?: EmailCta;
  footnote: string;
  siteUrl: string;
}

export function renderEmailLayout(options: LayoutOptions): string {
  const ctaHtml = options.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 4px;">
        <tr><td align="center" bgcolor="${COLORS.accent}" style="border-radius:4px;">
          <a href="${escapeHtml(options.cta.url)}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:${sans};font-size:15px;font-weight:bold;color:${COLORS.bg};text-decoration:none;">${escapeHtml(options.cta.label)} &rarr;</a>
        </td></tr>
      </table>`
    : '';

  const year = new Date().getUTCFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(options.heading)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.bg};">
<span style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(options.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.bg}">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${COLORS.surface};border:1px solid ${COLORS.border};">
      <tr><td style="background:${COLORS.bg};padding:22px 32px;border-bottom:3px solid ${COLORS.accent};">
        <span style="font-family:${serif};font-size:20px;font-weight:700;letter-spacing:2px;color:${COLORS.accent};">HERITAGE CINEMA</span>
      </td></tr>
      <tr><td style="padding:32px 32px 6px;">
        <h1 style="margin:0 0 12px;font-family:${serif};font-size:28px;line-height:1.25;font-weight:400;color:${COLORS.text};">${escapeHtml(options.heading)}</h1>
        <p style="margin:0 0 24px;font-family:${sans};font-size:15px;line-height:1.6;color:${COLORS.muted};">${escapeHtml(options.intro)}</p>
        ${options.bodyHtml}
        ${ctaHtml}
      </td></tr>
      <tr><td style="padding:12px 32px 30px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="border-top:1px solid ${COLORS.border};padding-top:20px;font-family:${sans};font-size:12px;line-height:1.6;color:${COLORS.muted};">
            <p style="margin:0 0 10px;">${escapeHtml(options.footnote)}</p>
            <p style="margin:0 0 10px;"><a href="${escapeHtml(options.siteUrl)}" style="color:${COLORS.accent};text-decoration:underline;">Visit Heritage Cinema</a> &nbsp;·&nbsp; <a href="${escapeHtml(options.siteUrl)}/tickets" style="color:${COLORS.accent};text-decoration:underline;">Your tickets</a></p>
            <p style="margin:0;color:#737987;">&copy; ${year} Heritage Cinema. This is an automated message; please do not reply.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

export function verificationCodeEmail(input: {
  code: string;
  registerUrl: string;
  siteUrl: string;
}): EmailContent {
  const bodyHtml = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.raised};border:1px solid ${COLORS.border};">
    <tr><td align="center" style="padding:22px 16px;">
      <p style="margin:0 0 10px;font-family:${sans};font-size:11px;font-weight:bold;letter-spacing:1.5px;color:${COLORS.muted};">YOUR 6-DIGIT CODE</p>
      <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:${COLORS.accent};">${escapeHtml(input.code)}</p>
    </td></tr>
  </table>
  <p style="margin:18px 0 0;font-family:${sans};font-size:14px;line-height:1.6;color:${COLORS.muted};">Enter this code on the registration page to finish creating your account. The code expires in 15 minutes.</p>`;

  return {
    subject: 'Verify your Heritage Cinema email',
    html: renderEmailLayout({
      preheader: `Your verification code is ${input.code}`,
      heading: 'Verify your email address',
      intro: 'One last step before your Heritage Cinema account is ready.',
      bodyHtml,
      cta: { label: 'Create your account', url: input.registerUrl },
      footnote: 'If you did not request a verification code, you can safely ignore this email.',
      siteUrl: input.siteUrl,
    }),
    text: `Your 6-digit Heritage Cinema verification code is ${input.code}.\n\nEnter it on ${input.registerUrl} to create your account. This code expires in 15 minutes.\n\nIf you did not request this email, you can safely ignore it.`,
  };
}

export function passwordResetEmail(input: {
  resetUrl: string;
  siteUrl: string;
}): EmailContent {
  const bodyHtml = `<p style="margin:18px 0 0;font-family:${sans};font-size:14px;line-height:1.6;color:${COLORS.muted};">Use the button below to choose a new password for your Heritage Cinema account. This link expires in 24 hours and can only be used once.</p>
  <p style="margin:16px 0 0;font-family:${sans};font-size:12px;line-height:1.6;color:${COLORS.muted};">If the button does not work, copy this link into your browser:<br><a href="${escapeHtml(input.resetUrl)}" style="color:${COLORS.accent};text-decoration:underline;">${escapeHtml(input.resetUrl)}</a></p>`;

  return {
    subject: 'Reset your Heritage Cinema password',
    html: renderEmailLayout({
      preheader: 'Choose a new password for your Heritage Cinema account',
      heading: 'Reset your password',
      intro: 'We received a request to reset your password.',
      bodyHtml,
      cta: { label: 'Choose a new password', url: input.resetUrl },
      footnote: 'If you did not request a password reset, you can safely ignore this email. Your password will not change.',
      siteUrl: input.siteUrl,
    }),
    text: `We received a request to reset your Heritage Cinema password.\n\nOpen this link within 24 hours to choose a new password:\n${input.resetUrl}\n\nIf you did not request a password reset, you can safely ignore this email. Your password will not change.`,
  };
}

export interface ConfirmationTicket {
  reference: string;
  qrToken: string | null;
  seat?: { rowLabel: string; seatNumber: string; category?: string } | null;
}

export interface ConfirmationBooking {
  reference: string;
  firstName: string;
  quantity: number;
  totalMinor: number;
  currency: string;
  movieTitle: string;
  locationName: string;
  locationTimezone: string;
  screenName: string;
  startsAt: Date | string;
  pickupReference?: string;
  concessions?: { name: string; quantity: number }[];
}

function summaryRow(label: string, value: string): string {
  return `<tr>
    <td style="padding:9px 12px 9px 0;border-bottom:1px solid ${COLORS.border};font-family:${sans};font-size:12px;letter-spacing:0.5px;color:${COLORS.muted};vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:9px 0;border-bottom:1px solid ${COLORS.border};font-family:${sans};font-size:14px;font-weight:bold;color:${COLORS.text};vertical-align:top;">${escapeHtml(value)}</td>
  </tr>`;
}

function ticketCard(ticket: ConfirmationTicket, index: number, total: number, booking: ConfirmationBooking) {
  const contentId = `ticket-qr-${index + 1}`;
  const qrValue = ticket.qrToken ?? ticket.reference;
  const seatLabel = ticket.seat
    ? `Row ${ticket.seat.rowLabel} · Seat ${ticket.seat.seatNumber}`
    : 'General admission · Open seating';
  const showtime = formatShowtime(booking.startsAt, booking.locationTimezone);

  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.raised};border:1px solid ${COLORS.border};margin:0 0 18px;">
    <tr><td bgcolor="${COLORS.accent}" style="padding:8px 18px;font-family:${sans};font-size:11px;font-weight:bold;letter-spacing:1.5px;color:${COLORS.bg};">
      HERITAGE CINEMA &nbsp;&middot;&nbsp; ADMIT ONE
    </td></tr>
    <tr>
      <td style="padding:18px;width:60%;vertical-align:top;">
        <p style="margin:0 0 4px;font-family:${sans};font-size:10px;font-weight:bold;letter-spacing:1.5px;color:${COLORS.accent};">${escapeHtml(ticket.seat?.category ?? 'GENERAL ADMISSION').toUpperCase()}</p>
        <p style="margin:0 0 12px;font-family:${serif};font-size:22px;line-height:1.2;color:${COLORS.text};">${escapeHtml(booking.movieTitle)}</p>
        <p style="margin:0 0 6px;font-family:${sans};font-size:13px;line-height:1.5;color:${COLORS.text};">${escapeHtml(showtime)}</p>
        <p style="margin:0 0 6px;font-family:${sans};font-size:13px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(booking.locationName)} &middot; ${escapeHtml(booking.screenName)}</p>
        <p style="margin:0 0 10px;font-family:${sans};font-size:13px;line-height:1.5;color:${COLORS.muted};">${escapeHtml(seatLabel)}</p>
        <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:12px;letter-spacing:0.5px;color:${COLORS.accent};">${escapeHtml(ticket.reference)}</p>
      </td>
      <td style="padding:18px;width:40%;vertical-align:top;text-align:center;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="background:#ffffff;">
          <tr><td style="padding:8px;"><img src="cid:${contentId}" width="132" height="132" alt="Ticket QR code" style="display:block;width:132px;height:132px;border:0;"></td></tr>
        </table>
        <p style="margin:8px 0 0;font-family:${sans};font-size:11px;color:${COLORS.muted};">Scan at the entrance</p>
      </td>
    </tr>
    <tr><td colspan="2" style="border-top:1px dashed ${COLORS.border};padding:10px 18px;font-family:${sans};font-size:11px;color:${COLORS.muted};">
      Ticket ${index + 1} of ${total} &middot; Booking ${escapeHtml(booking.reference)} &middot; Present this QR code at the cinema.
    </td></tr>
  </table>`;

  const attachment: EmailAttachment = {
    filename: `ticket-${index + 1}-qr.png`,
    content: ticketQrPng(qrValue).toString('base64'),
    content_type: 'image/png',
    content_id: contentId,
  };
  return { html, attachment, seatLabel, showtime };
}

export function bookingConfirmationEmail(input: {
  booking: ConfirmationBooking;
  tickets: ConfirmationTicket[];
  ticketsUrl: string;
  siteUrl: string;
}): EmailContent {
  const { booking, tickets } = input;
  const showtime = formatShowtime(booking.startsAt, booking.locationTimezone);
  const summary = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 30px;">
    ${summaryRow('Movie', booking.movieTitle)}
    ${summaryRow('When', showtime)}
    ${summaryRow('Cinema', `${booking.locationName} · ${booking.screenName}`)}
    ${summaryRow('Booking reference', booking.reference)}
    ${summaryRow('Tickets', String(booking.quantity))}
    ${(booking.concessions ?? []).map((item) => summaryRow('Concession', `${item.quantity} × ${item.name}`)).join('')}
    ${booking.pickupReference ? summaryRow('Pickup reference', booking.pickupReference) : ''}
    ${summaryRow('Total paid', formatMoney(booking.totalMinor, booking.currency))}
  </table>`;

  const renderedTickets = tickets.map((ticket, index) =>
    ticketCard(ticket, index, tickets.length, booking),
  );
  const attachments = renderedTickets.map((ticket) => ticket.attachment);
  const greeting = booking.firstName ? `, ${booking.firstName}` : '';
  const textLines = [
    `Hello${greeting},`,
    '',
    `Your Heritage Cinema booking ${booking.reference} is confirmed.`,
    `Movie: ${booking.movieTitle}`,
    `When: ${showtime}`,
    `Cinema: ${booking.locationName} · ${booking.screenName}`,
    `Tickets: ${booking.quantity}`,
    ...(booking.concessions ?? []).map((item) => `Concession: ${item.quantity} × ${item.name}`),
    ...(booking.pickupReference ? [`Pickup reference: ${booking.pickupReference} (show at the cinema counter)`] : []),
    `Total paid: ${formatMoney(booking.totalMinor, booking.currency)}`,
    '',
    'Your tickets (the HTML version of this email includes a scannable QR code for each ticket):',
    ...renderedTickets.map(
      (ticket, index) =>
        `${index + 1}. ${tickets[index].reference} — ${ticket.seatLabel} (${ticket.showtime})`,
    ),
    '',
    `View your tickets: ${input.ticketsUrl}`,
    '',
    'If you checked out as a guest, open this link in the browser you used to book, or sign in with your email to view your tickets.',
  ];

  return {
    subject: `Your Heritage Cinema tickets — ${booking.reference}`,
    html: renderEmailLayout({
      preheader: `Booking ${booking.reference} is confirmed. Your tickets are inside.`,
      heading: 'Your booking is confirmed',
      intro: `Hello${greeting}! Your seats are reserved. Your tickets with scannable QR codes are below.`,
      bodyHtml: `${summary}<p style="margin:0 0 16px;font-family:${serif};font-size:20px;color:${COLORS.text};">Your tickets</p>${renderedTickets.map((t) => t.html).join('')}`,
      cta: { label: 'View your tickets', url: input.ticketsUrl },
      footnote:
        'If you checked out as a guest, open the button above in the browser you used to book, or sign in with your email address to access your tickets.',
      siteUrl: input.siteUrl,
    }),
    text: textLines.join('\n'),
    attachments,
  };
}
