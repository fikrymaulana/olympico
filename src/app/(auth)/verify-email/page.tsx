import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyForm } from './verify-form';

export const metadata: Metadata = { title: 'Confirm your email · Olympico', referrer: 'no-referrer' };

export default function VerifyEmailPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = typeof searchParams.token === 'string' ? searchParams.token : '';
  return (
    <AuthShell title="Confirm your email">
      {token ? (
        <VerifyForm token={token} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-lg">This page needs the link from your email. Open the email we sent and use the link in it.</p>
          <p className="text-base">
            Lost the email?{' '}
            <Link href="/signin" className="underline decoration-2 underline-offset-2">
              Sign in
            </Link>{' '}
            and we will offer to send a new one.
          </p>
        </div>
      )}
    </AuthShell>
  );
}
