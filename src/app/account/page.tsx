import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { getCurrentUser } from '@/lib/auth/session';
import { signOutAction } from '../(auth)/actions';

export const metadata: Metadata = { title: 'Your account · JISMO' };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');

  return (
    <AuthShell title={`Hi, ${user.firstName}`} intro={<p>You are signed in as {user.email}.</p>}>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="children-heading">
          <h2 id="children-heading" className="text-2xl">
            Your children
          </h2>
          <p className="mt-2 text-lg leading-relaxed">
            Inviting your children by email is the next feature being built. It is not available yet.
          </p>
        </section>
        <form action={signOutAction}>
          <SignOutButton />
        </form>
      </div>
    </AuthShell>
  );
}
