import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignInForm } from './signin-form';

export const metadata: Metadata = { title: 'Sign in · Olympico' };

export default function SignInPage({ searchParams }: { searchParams: { signed_out?: string; reset?: string } }) {
  return (
    <AuthShell
      title="Sign in"
      label="Parents and students"
      footer={
        <p>
          New to Olympico?{' '}
          <Link href="/register" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
            Create a parent account
          </Link>
        </p>
      }
    >
      <SignInForm signedOut={searchParams.signed_out === '1'} passwordReset={searchParams.reset === '1'} />
    </AuthShell>
  );
}
