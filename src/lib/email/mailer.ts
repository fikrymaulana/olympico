/**
 * Outgoing email.
 *
 * MAIL_TRANSPORT=console (default outside production) prints the message to
 * the server console so verification links can be followed locally without an
 * SMTP server. MAIL_TRANSPORT=smtp uses the SMTP_* settings and is required in
 * production.
 */

import nodemailer from 'nodemailer';

export type EmailMessage = { to: string; subject: string; text: string };

export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  async send(message: EmailMessage): Promise<void> {
    // Development only: the body contains a secret link.
    console.warn(`\n[mail] To: ${message.to}\n[mail] Subject: ${message.subject}\n${message.text}\n`);
  }
}

export class SmtpMailer implements Mailer {
  private transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({ from: process.env.EMAIL_FROM, ...message });
  }
}

export function createMailerFromEnv(env: Record<string, string | undefined> = process.env): Mailer {
  const isProduction = env.NODE_ENV === 'production';
  const transport = env.MAIL_TRANSPORT ?? (isProduction ? 'smtp' : 'console');
  if (transport === 'console') {
    if (isProduction) throw new Error('MAIL_TRANSPORT=console is not allowed in production.');
    return new ConsoleMailer();
  }
  if (transport === 'smtp') {
    if (!env.SMTP_HOST || !env.EMAIL_FROM) throw new Error('SMTP_HOST and EMAIL_FROM must be set for MAIL_TRANSPORT=smtp.');
    return new SmtpMailer();
  }
  throw new Error(`Unknown MAIL_TRANSPORT "${transport}". Use "console" or "smtp".`);
}

/** Test helper: keeps sent messages in memory. */
export class MemoryMailer implements Mailer {
  sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}
