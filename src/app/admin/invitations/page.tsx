import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { CreateInviteForm } from '@/components/admin/pilot-forms';
import { signupNeedsInvite } from '@/lib/auth/config';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { listSignupInvitations, type InviteStatus } from '@/lib/auth/signup-invitations';
import { cancelInviteAction } from '../pilot-actions';

export const metadata: Metadata = { title: 'Sign-up codes · Olympico admin' };
export const dynamic = 'force-dynamic';

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const STATUS: Record<InviteStatus, { label: string; style: string }> = {
  waiting: { label: 'Not used yet', style: 'border-ink bg-white' },
  used: { label: 'Used', style: 'border-correct bg-correct-tint text-correct' },
  expired: { label: 'Expired', style: 'border-dashed border-ink bg-white text-ink-soft' },
  cancelled: { label: 'Cancelled', style: 'border-dashed border-ink bg-white text-ink-soft' },
};

export default async function InvitationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const invites = (await listSignupInvitations(getAuthContext(), user))!;
  const required = signupNeedsInvite();

  return (
    <AdminShell email={user.email} current="invitations">
      <h1 className="text-3xl font-semibold sm:text-4xl">Sign-up codes</h1>
      <p className="mt-2 max-w-3xl text-base text-ink-soft">
        {required
          ? 'During the pilot, a parent can create an account only with a code from you. Make one code per family and give it to them yourself. Each code works once.'
          : 'Sign-up is open to everyone on this server (SIGNUP_MODE=open), so codes are optional.'}
      </p>

      <section aria-labelledby="new-code-heading" className="piece mt-8 p-5 sm:p-7">
        <h2 id="new-code-heading" className="mb-4 text-2xl">Make a code</h2>
        <CreateInviteForm />
      </section>

      <section aria-labelledby="codes-heading" className="mt-10">
        <h2 id="codes-heading" className="text-2xl">Codes made ({invites.length})</h2>
        {invites.length === 0 ? (
          <p className="mt-3 text-lg">No codes yet. Codes are shown once when you make them; this list shows what happened to each.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-col gap-3 rounded-field border-2 border-ink bg-white px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-lg font-medium">{invite.note || 'No note'}</span>
                  <span className="break-words text-sm text-ink-soft">
                    Made {date.format(invite.createdAt)}{invite.createdByEmail ? ` by ${invite.createdByEmail}` : ''} ·{' '}
                    {invite.status === 'used'
                      ? `used ${date.format(invite.usedAt!)}${invite.usedByEmail ? ` by ${invite.usedByEmail}` : ''}`
                      : invite.status === 'waiting'
                        ? `works until ${date.format(invite.expiresAt)}`
                        : invite.status === 'expired'
                          ? `ended ${date.format(invite.expiresAt)}`
                          : 'cancelled'}
                  </span>
                </div>
                <span className={`self-start rounded-btn border-2 px-2 py-0.5 text-sm font-medium sm:self-center ${STATUS[invite.status].style}`}>{STATUS[invite.status].label}</span>
                {invite.status === 'waiting' && (
                  <form action={cancelInviteAction}>
                    <input type="hidden" name="invitationId" value={invite.id} />
                    <button type="submit" aria-label={`Cancel the code${invite.note ? ` for ${invite.note}` : ''}`} className="piece-press min-h-[44px] px-4 py-2 text-base font-medium">
                      Cancel code
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
