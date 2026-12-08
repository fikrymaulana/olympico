import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { InviteForm } from '@/components/family/invite-form';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getFamilyOverview } from '@/lib/family/service';
import { isEmailEnabled } from '@/lib/email/mailer';
import { signOutAction } from '../(auth)/actions';
import { cancelInvitationAction } from './actions';

export const metadata: Metadata = { title: 'Your account · Olympico' };
export const dynamic = 'force-dynamic';

const gradeName = (code: string | null) => (code ? `Primary ${code.slice(1)}` : 'Grade not set');
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role === 'student') redirect('/student');
  if (user.role === 'admin') redirect('/admin');

  const { children, pending } = await getFamilyOverview(getAuthContext(), user.id);

  return (
    <AuthShell title={`Hi, ${user.firstName}`} intro={<p>You are signed in as {user.email}.</p>}>
      <div className="flex flex-col gap-8">
        <section aria-labelledby="children-heading">
          <h2 id="children-heading" className="text-2xl">
            Your children
          </h2>
          {children.length === 0 ? (
            <p className="mt-2 text-lg leading-relaxed">
              No children have joined yet. Invite each child below; they choose their own password when they join.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {children.map((child) => (
                <li key={child.userId} className="flex flex-col gap-3 rounded-field border-2 border-ink px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-lg font-medium">
                      {child.firstName} {child.lastName}
                    </p>
                    <p className="text-base text-ink-soft">
                      {gradeName(child.grade)} · {child.email}
                    </p>
                  </div>
                  <Link
                    href={`/account/children/${child.userId}`}
                    className="piece-press inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-base font-medium"
                  >
                    See {child.firstName}&apos;s progress
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {pending.length > 0 && (
          <section aria-labelledby="pending-heading">
            <h2 id="pending-heading" className="text-2xl">
              Waiting to join
            </h2>
            <ul className="mt-3 flex flex-col gap-3">
              {pending.map((invite) => (
                <li key={invite.id} className="flex flex-col gap-3 rounded-field border-2 border-dashed border-ink px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-lg font-medium">
                      {invite.firstName} {invite.lastName}
                    </p>
                    <p className="text-base text-ink-soft">
                      {gradeName(invite.grade)} · {invite.email} · link works until {dateFormat.format(invite.expiresAt)}
                    </p>
                  </div>
                  <form action={cancelInvitationAction}>
                    <input type="hidden" name="invitationId" value={invite.id} />
                    <button
                      type="submit"
                      aria-label={`Cancel the invitation for ${invite.firstName}`}
                      className="piece-press min-h-[44px] px-4 py-2 text-base font-medium"
                    >
                      Cancel invitation
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="invite-heading">
          <h2 id="invite-heading" className="text-2xl">
            Invite a child
          </h2>
          <div className="mt-3">
            <InviteForm emailEnabled={isEmailEnabled()} />
          </div>
        </section>

        <form action={signOutAction} className="border-t-2 border-ink pt-6">
          <SignOutButton />
        </form>
      </div>
    </AuthShell>
  );
}
