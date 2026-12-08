import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { STATUS_LABEL, STATUS_STYLE } from '@/components/admin/status';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { listPaperOptions, listQuestions, type QuestionFilters } from '@/lib/admin/questions';

export const metadata: Metadata = { title: 'Question bank · Olympico admin' };
export const dynamic = 'force-dynamic';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';
const selectClass = 'min-h-[48px] w-full min-w-0 rounded-field border-2 border-ink bg-white px-3 text-base';

export default async function QuestionBankPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');

  const filters: QuestionFilters = {
    subject: one(searchParams.subject), grade: one(searchParams.grade), status: one(searchParams.status),
    q: one(searchParams.q), page: Number(one(searchParams.page)) || 1,
    paper: one(searchParams.paper), needs: one(searchParams.needs),
  };
  const result = (await listQuestions(getAuthContext(), user, filters))!;
  const papers = await listPaperOptions(getAuthContext(), user);
  const filtered = Boolean(filters.subject || filters.grade || filters.status || filters.q || filters.paper || filters.needs);
  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    for (const key of ['subject', 'grade', 'status', 'q', 'paper', 'needs'] as const) if (filters[key]) params.set(key, String(filters[key]));
    params.set('page', String(page));
    return `/admin/questions?${params}`;
  };

  return (
    <AdminShell email={user.email} current="questions">
      <h1 className="text-3xl font-semibold sm:text-4xl">Question bank</h1>
      <p className="mt-2 text-base text-ink-soft">
        Children only see questions marked Published. Editing a published question sends it back to review.
      </p>

      <form method="get" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,2fr)] lg:items-end">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Subject
          <select name="subject" defaultValue={filters.subject} className={selectClass}>
            <option value="">All subjects</option>
            <option value="MA">Mathematics</option>
            <option value="SC">Science</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Grade
          <select name="grade" defaultValue={filters.grade} className={selectClass}>
            <option value="">All grades</option>
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={`P${n}`}>Primary {n}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Status
          <select name="status" defaultValue={filters.status} className={selectClass}>
            <option value="">Any status</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Question text contains
          <input type="search" name="q" defaultValue={filters.q} maxLength={100} className={selectClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium lg:col-span-2">
          Paper
          <select name="paper" defaultValue={filters.paper} className={selectClass}>
            <option value="">Any paper, and questions without one</option>
            {papers.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            <option value="none">Not from a paper (samples and our own)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Still needs
          <select name="needs" defaultValue={filters.needs} className={selectClass}>
            <option value="">Anything</option>
            <option value="answer">Answer check</option>
            <option value="topic">Topic</option>
          </select>
        </label>
        <button type="submit" className="piece-press min-h-[48px] bg-tangerine px-5 text-base font-medium lg:col-start-5 lg:self-end">
          Show questions
        </button>
      </form>

      <p className="mt-6 text-base" aria-live="polite">
        {result.total === 1 ? '1 question' : `${result.total} questions`}
        {filtered && (
          <>
            {' '}match these filters.{' '}
            <Link href="/admin/questions" className="font-medium underline decoration-2 underline-offset-2">Clear filters</Link>
          </>
        )}
      </p>

      {result.rows.length === 0 ? (
        <div className="piece mt-4 p-6">
          <p className="text-lg">{filtered ? 'No questions match these filters.' : 'The question bank is empty. Questions arrive from the paper importer or the sample seed (npm run db:seed).'}</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {result.rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/questions/${row.id}`}
                className="flex flex-col gap-2 rounded-field border-2 border-ink bg-white px-4 py-3 hover:bg-paper sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="flex flex-1 flex-col">
                  {row.position && <span className="text-sm text-ink-soft">{row.position}</span>}
                  <span className="text-base">{row.stem}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${row.subject === 'Mathematics' ? 'border-maths text-maths' : 'border-science text-science'}`}>
                    {row.subject} {row.grade}
                  </span>
                  {row.difficulty && <span className="text-ink-soft">{row.difficulty}</span>}
                  {row.isSample && <span className="text-ink-soft">sample</span>}
                  {row.verification !== 'verified' && <span className="rounded-btn border-2 border-dashed border-ink px-2 py-0.5 font-medium">Answer not checked</span>}
                  {!row.hasTopic && <span className="rounded-btn border-2 border-dashed border-ink px-2 py-0.5 font-medium">No topic</span>}
                  <span className={`rounded-btn border-2 px-2 py-0.5 font-medium ${STATUS_STYLE[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {result.pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex flex-wrap items-center gap-4 text-base">
          {result.page > 1 && <Link href={pageHref(result.page - 1)} className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">Previous page</Link>}
          <span>Page {result.page} of {result.pages}</span>
          {result.page < result.pages && <Link href={pageHref(result.page + 1)} className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">Next page</Link>}
        </nav>
      )}
    </AdminShell>
  );
}
