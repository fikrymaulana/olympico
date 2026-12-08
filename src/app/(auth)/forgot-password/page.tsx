import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { isEmailEnabled } from '@/lib/email/mailer';
import { ForgotPasswordForm } from './forgot-form';

export const metadata: Metadata = { title: 'Forgot your password · Olympico' };

export const dynamic = 'force-dynamic';

export default function ForgotPasswordPage() {
  const emailEnabled = isEmailEnabled();
  return (
    <AuthShell
      title="Forgot your password?"
      label="Parents and students"
      intro={
        emailEnabled ? (
          <p>Enter the email address you sign in with. We will send a link to choose a new password.</p>
        ) : (
          <p>During the pilot, Olympico does not send email. The person who invited you can give you a link to choose a new password.</p>
        )
      }
      footer={
        <p>
          Remembered it?{' '}
          <Link href="/signin" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
            Back to sign in
          </Link>
        </p>
      }
    >
      {emailEnabled ? (
        <ForgotPasswordForm />
      ) : (
        <div className="flex flex-col gap-3 text-lg leading-relaxed">
          <p>Contact them by the usual way (for example a message or a call) and tell them the email address you sign in with.</p>
          <p>The link they send you works once, for 24 hours. Children: ask your parent to arrange it.</p>
        </div>
      )}
    </AuthShell>
  );
}
