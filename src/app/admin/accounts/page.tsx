import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { FindAccountForm } from '@/components/admin/pilot-forms';
import { getCurrentUser } from '@/lib/auth/session';
import { isEmailEnabled } from '@/lib/email/mailer';

export const metadata: Metadata = { title: 'Accounts · Olympico admin' };
export const dynamic = 'force-dynamic';

export default async function AccountsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');

  return (
    <AdminShell email={user.email} current="accounts">
      <h1 className="text-3xl font-semibold sm:text-4xl">Accounts</h1>
      <p className="mt-2 max-w-3xl text-base text-ink-soft">
        Look up one parent or student by the email address they sign in with, to help them get back in.
        {isEmailEnabled()
          ? ' They can also reset their password themselves from the sign-in page.'
          : ' Olympico does not send email during the pilot, so a password reset link from here is the only way to reset a forgotten password.'}
        {' '}Every link you make is recorded with your account.
      </p>
      <section aria-labelledby="find-heading" className="piece mt-8 p-5 sm:p-7">
        <h2 id="find-heading" className="mb-4 text-2xl">Find an account</h2>
        <FindAccountForm />
      </section>
    </AdminShell>
  );
}
