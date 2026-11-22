/**
 * Outgoing email.
 *
 * MAIL_TRANSPORT=console (default outside production) prints the message to
 * the server console so verification links can be followed locally without an
 * SMTP server. MAIL_TRANSPORT=smtp uses the SMTP_* settings.
 * MAIL_TRANSPORT=off (pilot without email, ADR 0016) sends nothing: sign-up
 * codes stand in for email confirmation, parents get their child's join link
 * on screen, and admins make password reset links (T-705).
 *
 * The app never builds the mailer just to sign someone in: getAuthContext
 * passes a LazyMailer that checks the settings on the first message (KI-097).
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

type Env = Record<string, string | undefined>;

/** False when MAIL_TRANSPORT=off: the app works without sending any email. */
export function isEmailEnabled(env: Env = process.env): boolean {
  return (env.MAIL_TRANSPORT ?? '').trim().toLowerCase() !== 'off';
}

/** Builds the real mailer on the first message, so a settings problem only affects email. */
export class LazyMailer implements Mailer {
  private inner: Mailer | undefined;
  constructor(private readonly env: Env = process.env) {}

  async send(message: EmailMessage): Promise<void> {
    this.inner ??= createMailerFromEnv(this.env);
    await this.inner.send(message);
  }
}

/** The mailer for the app, or null when email is turned off. */
export function appMailer(env: Env = process.env): Mailer | null {
  return isEmailEnabled(env) ? new LazyMailer(env) : null;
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
  if (transport === 'off') throw new Error('Email is turned off (MAIL_TRANSPORT=off); nothing should be sent.');
  throw new Error(`Unknown MAIL_TRANSPORT "${transport}". Use "console", "smtp" or "off".`);
}

/** Test helper: keeps sent messages in memory. */
export class MemoryMailer implements Mailer {
  sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}
