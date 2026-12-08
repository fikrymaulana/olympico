import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { getAuthContext } from '@/lib/auth/session';
import { previewInvitation } from '@/lib/family/service';
import { JoinForm } from './join-form';

export const metadata: Metadata = { title: 'Join Olympico', referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function JoinPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = typeof searchParams.token === 'string' ? searchParams.token : '';
  let invitation = null;
  let failed = false;
  try {
    invitation = token ? await previewInvitation(getAuthContext(), token) : null;
  } catch (error) {
    failed = true;
    const e = (error ?? {}) as { name?: string; code?: string };
    console.error(`[family] join preview failed: ${[e.name, e.code].filter(Boolean).join(' ') || 'unknown error'}`);
  }

  if (!invitation) {
    return (
      <AuthShell title="This invitation can't be used" label="Joining Olympico">
        <div className="flex flex-col gap-3 text-lg">
          <p>
            {failed
              ? 'Something went wrong on our side. Please try the link again in a moment.'
              : 'The link may have expired, been used already, or been cancelled. Ask your parent to send you a new invitation.'}
          </p>
          <p className="text-base">
            Already joined?{' '}
            <Link href="/signin" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
              Sign in
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={`Welcome, ${invitation.childFirstName}!`}
      label="Joining Olympico"
      intro={
        <p>
          {invitation.parentFirstName} set up Olympico for you
          {invitation.grade ? ` in Primary ${invitation.grade.slice(1)}` : ''}. Choose a password and you&apos;re in.
        </p>
      }
    >
      <JoinForm token={token} email={invitation.childEmail} />
    </AuthShell>
  );
}
