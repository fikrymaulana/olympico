import { SampleQuestion } from '@/components/sample-question';

export default function Home() {
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-8">
      <header className="flex items-baseline justify-between py-6">
        <p className="font-display text-2xl font-semibold tracking-tight">JISMO</p>
        <p className="text-sm text-ink-soft">Internal preview</p>
      </header>

      <main className="flex-1 pb-12 pt-4 sm:pt-10">
        <div className="grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
              Maths and Science practice,{' '}
              <span className="highlight">one question at a time.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">
              For pupils in Primary 1 to 6. A parent sets up the family account and invites each
              child by email, and each child chooses their own password.
            </p>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-8" aria-label="Subjects">
              <li className="relative pt-8">
                <span className="subject-tab absolute left-3 top-0 bg-maths">Maths</span>
                <p className="piece px-4 py-3 text-base">Primary 1 to 6</p>
              </li>
              <li className="relative pt-8">
                <span className="subject-tab absolute left-3 top-0 bg-science">Science</span>
                <p className="piece px-4 py-3 text-base">Primary 2 to 6</p>
              </li>
            </ul>

            <div className="mt-10 max-w-xl rounded-card border-2 border-dashed border-ink px-5 py-4">
              <h2 className="text-xl">Sign-up isn&apos;t open yet</h2>
              <p className="mt-1 text-base leading-relaxed text-ink-soft">
                Parent accounts and child invitations are being built now. Until then, there is no
                sign-up or sign-in on this site.
              </p>
            </div>
          </div>

          <SampleQuestion />
        </div>
      </main>

      <footer className="border-t-2 border-ink py-5 text-sm text-ink-soft">
        <p>
          Internal preview. The sample question was written for this page; no JISMO paper content
          is shown.
        </p>
      </footer>
    </div>
  );
}
