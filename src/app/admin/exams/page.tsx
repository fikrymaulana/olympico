import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { CreateExamForm } from '@/components/admin/exam-forms';
import { EXAM_STATUS_LABEL, EXAM_STATUS_STYLE } from '@/components/admin/status';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { listExamPapers } from '@/lib/admin/exams';

export const metadata: Metadata = { title: 'Mock exams · Olympico admin' };
export const dynamic = 'force-dynamic';

export default async function AdminExamsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const exams = (await listExamPapers(getAuthContext(), user))!;

  return (
    <AdminShell email={user.email} current="exams">
      <h1 className="text-3xl font-semibold sm:text-4xl">Mock exams</h1>
      <p className="mt-2 text-base text-ink-soft">
        Children see a published exam when it matches their grade and every question in it is published.
      </p>

      <section aria-labelledby="new-heading" className="piece mt-6 p-5 sm:p-7">
        <h2 id="new-heading" className="mb-4 text-2xl">New mock exam</h2>
        <CreateExamForm />
      </section>

      <section aria-labelledby="list-heading" className="mt-10">
        <h2 id="list-heading" className="text-2xl">All mock exams ({exams.length})</h2>
        {exams.length === 0 ? (
          <p className="mt-3 text-lg">No mock exams yet. Create the first one above.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {exams.map((exam) => (
              <li key={exam.id}>
                <Link
                  href={`/admin/exams/${exam.id}`}
                  className="flex flex-col gap-2 rounded-field border-2 border-ink bg-white px-4 py-3 hover:bg-paper sm:flex-row sm:items-center sm:gap-4"
                >
                  <span className="flex flex-1 flex-col">
                    <span className="text-lg font-medium">{exam.title}</span>
                    <span className="text-sm text-ink-soft">
                      {exam.questionCount === 1 ? '1 question' : `${exam.questionCount} questions`}
                      {' · '}
                      {exam.durationMinutes ? `${exam.durationMinutes} minutes` : 'no time limit'}
                      {' · '}
                      {exam.timesStarted === 0 ? 'not started by anyone' : exam.timesStarted === 1 ? 'started once' : `started ${exam.timesStarted} times`}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${exam.subject === 'Mathematics' ? 'border-maths text-maths' : 'border-science text-science'}`}>
                      {exam.subject} {exam.grade}
                    </span>
                    <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${EXAM_STATUS_STYLE[exam.status]}`}>{EXAM_STATUS_LABEL[exam.status]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}
