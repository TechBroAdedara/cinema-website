import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EmailAttachment {
  filename: string;
  content: string;
  content_type: string;
  content_id?: string;
}

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
  idempotencyKey?: string;
}

@Injectable()
export class EmailService {
  constructor(private readonly config: ConfigService) {}

  async send(message: EmailMessage): Promise<{ id?: string }> {
    const apiKey = this.config.get<string>('notifications.emailApiKey');
    const from = this.config.get<string>('notifications.emailFrom');
    if (!apiKey || !from) throw new Error('Email delivery is not configured');

    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
    if (message.idempotencyKey) headers['Idempotency-Key'] = message.idempotencyKey;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        from,
        to: Array.isArray(message.to) ? message.to : [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.attachments?.length ? { attachments: message.attachments } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Email delivery failed (${response.status}): ${body.slice(0, 300)}`);
    }
    return (await response.json()) as { id?: string };
  }
}
