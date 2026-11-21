import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Create a parent account · JISMO' };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create a parent account"
      intro={<p>Parents sign up first. After that you can invite each child by email, and they choose their own password.</p>}
      footer={
        <p>
          Already have an account?{' '}
          <Link href="/signin" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">
            Sign in
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
