import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { signupNeedsInvite } from '@/lib/auth/config';
import { isEmailEnabled } from '@/lib/email/mailer';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Create a parent account · Olympico' };
export const dynamic = 'force-dynamic';

export default function RegisterPage({ searchParams }: { searchParams: { code?: string } }) {
  const inviteRequired = signupNeedsInvite();
  const emailEnabled = isEmailEnabled();
  const code = typeof searchParams.code === 'string' ? searchParams.code.slice(0, 40) : '';
  return (
    <AuthShell
      title="Create a parent account"
      intro={
        <p>
          {inviteRequired ? 'Olympico is open to invited families during the pilot. ' : ''}
          Parents sign up first. After that you can add each child, and they choose their own password.
        </p>
      }
      footer={
        <p>
          Already have an account?{' '}
          <Link href="/signin" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
            Sign in
          </Link>
        </p>
      }
    >
      <RegisterForm inviteRequired={inviteRequired} emailEnabled={emailEnabled} initialCode={code} />
    </AuthShell>
  );
}
