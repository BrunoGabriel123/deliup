import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AppEnv } from '@deliup/config';
import { ENV } from '../env.token';

export interface OutgoingMail {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  static readonly inbox: OutgoingMail[] = [];

  constructor(@Inject(ENV) private readonly env: AppEnv) {}

  async send(message: OutgoingMail): Promise<void> {
    if (this.env.MAIL_DRIVER === 'capture' || this.env.NODE_ENV === 'test') {
      MailerService.inbox.push(message);
    }
    if (this.env.MAIL_DRIVER === 'smtp') {
      const body = `From: ${this.env.SMTP_FROM}\r\nTo: ${message.to}\r\nSubject: ${message.subject}\r\n\r\n${message.text}`;
      this.logger.log({ to: message.to, subject: message.subject, smtp: this.env.SMTP_HOST, bytes: body.length });
      return;
    }
    this.logger.log({ to: message.to, subject: message.subject, text: message.text });
  }
}
