import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { checkResetToken } from '@/lib/auth/password-reset';
import { getAuthContext, getRequestMeta } from '@/lib/auth/session';
import { ResetPasswordForm } from './reset-form';

export const metadata: Metadata = { title: 'Choose a new password · JISMO', referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

function AskAgain({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">{message}</p>
      <Link href="/forgot-password" className="piece-press inline-flex min-h-[52px] items-center justify-center bg-tangerine px-5 py-3 text-lg font-medium">
        Ask for a new link
      </Link>
    </div>
  );
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = typeof searchParams.token === 'string' ? searchParams.token : '';
  const check = token ? await checkResetToken(getAuthContext(), token, getRequestMeta()) : null;

  return (
    <AuthShell title="Choose a new password" label="Parents and students">
      {!token ? (
        <AskAgain message="This page needs the link from your reset email. Open the email and use the link in it." />
      ) : check?.ok ? (
        <ResetPasswordForm token={token} />
      ) : check?.code === 'RATE_LIMITED' ? (
        <p className="text-lg">Too many attempts from this connection. Please try again in an hour.</p>
      ) : (
        <AskAgain message="This link has expired or was already used. Links work once, for 60 minutes." />
      )}
    </AuthShell>
  );
}
