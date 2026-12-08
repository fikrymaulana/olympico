import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';

export const metadata: Metadata = { title: 'Draft privacy notice · Olympico' };

// Factual summary of what the code collects today and what is planned
// (docs/SECURITY_AND_PRIVACY.md). Not legal text: pending Indonesian legal review (ADR 0009).
export default function PrivacyPage() {
  return (
    <AuthShell
      title="How we handle your data"
      intro={
        <p className="rounded-field border-2 border-dashed border-ink px-4 py-3 text-base">
          <strong className="font-medium">Draft.</strong> This notice has not been reviewed by a lawyer yet. It describes
          what this preview of Olympico actually stores.
        </p>
      }
    >
      <div className="flex flex-col gap-6 text-base leading-relaxed">
        <section aria-labelledby="parents">
          <h2 id="parents" className="text-xl">Parent accounts</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Your name and email address, to identify you and contact you about your account.</li>
            <li>Your password, stored only as an argon2id hash. We cannot read it.</li>
            <li>When you sign in, the time, plus your browser and network address for the session, so we can protect your account.</li>
          </ul>
        </section>
        <section aria-labelledby="children">
          <h2 id="children" className="text-xl">Children (when invitations are available)</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Only what learning needs: name, the email you invite them with, their grade, and their practice and exam activity.</li>
            <li>No date of birth, photos or location.</li>
            <li>A child can use Olympico only after a parent gives consent, and a parent can withdraw it at any time.</li>
          </ul>
        </section>
        <section aria-labelledby="storage">
          <h2 id="storage" className="text-xl">Where it is kept</h2>
          <p className="mt-2">
            On Olympico&apos;s own PostgreSQL database. We do not sell personal data or use it for advertising. The hosting
            location and how long data is kept will be set after legal review.
          </p>
        </section>
      </div>
    </AuthShell>
  );
}
