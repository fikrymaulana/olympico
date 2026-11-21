import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from './forgot-form';

export const metadata: Metadata = { title: 'Forgot your password · JISMO' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      label="Parents and students"
      intro={<p>Enter the email address you sign in with. We will send a link to choose a new password.</p>}
      footer={
        <p>
          Remembered it?{' '}
          <Link href="/signin" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
            Back to sign in
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
