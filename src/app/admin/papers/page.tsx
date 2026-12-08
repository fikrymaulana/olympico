import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { CreatePaperForm } from '@/components/admin/rights-forms';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { listPapers } from '@/lib/admin/rights';

export const metadata: Metadata = { title: 'Papers and rights · Olympico admin' };
export const dynamic = 'force-dynamic';

export default async function PapersPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const papers = (await listPapers(getAuthContext(), user))!;

  return (
    <AdminShell email={user.email} current="papers">
      <h1 className="text-3xl font-semibold sm:text-4xl">Papers and rights</h1>
      <p className="mt-2 max-w-3xl text-base text-ink-soft">
        Questions from an original paper reach students only while a current rights grant allows it and an admin has published them.
        Sample questions written for development have no paper and are not affected.
      </p>

      <section aria-labelledby="papers-heading" className="mt-8">
        <h2 id="papers-heading" className="text-2xl">Recorded papers ({papers.length})</h2>
        {papers.length === 0 ? (
          <p className="mt-3 text-lg">No papers recorded yet. Papers arrive with imported questions, or you can record one below.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {papers.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/papers/${p.id}`} className="flex flex-col gap-2 rounded-field border-2 border-ink bg-white px-4 py-3 hover:bg-paper sm:flex-row sm:items-center sm:gap-4">
                  <span className="flex flex-1 flex-col">
                    <span className="text-lg font-medium">{p.title}</span>
                    <span className="text-sm text-ink-soft">
                      {p.year} {p.season === 'spring' ? 'Spring' : 'Autumn'} · {p.editionLocale === 'id' ? 'Indonesian' : 'English'}
                      {p.isPracticePaper ? ' · practice paper' : ''} · {p.questionCount === 1 ? '1 question' : `${p.questionCount} questions`}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${p.subject === 'Mathematics' ? 'border-maths text-maths' : 'border-science text-science'}`}>{p.subject} {p.grade}</span>
                    <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${p.studentsMaySee ? 'border-correct bg-correct-tint text-correct' : 'border-dashed border-ink bg-white'}`}>
                      {p.studentsMaySee ? 'Students may see' : 'Not for students'}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="new-heading" className="piece mt-10 p-5 sm:p-7">
        <h2 id="new-heading" className="mb-4 text-2xl">Record a paper</h2>
        <CreatePaperForm />
      </section>
    </AdminShell>
  );
}
