import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { RecordGrantForm, RevokeGrantForm } from '@/components/admin/rights-forms';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getPaper, type GrantRow } from '@/lib/admin/rights';

export const metadata: Metadata = { title: 'Paper rights · Olympico admin' };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const day = (iso: string) => when.format(new Date(`${iso}T00:00:00Z`));

const SCOPE: Record<GrantRow['scope'], string> = {
  internal_review: 'Admins only',
  enrolled_students: 'Signed-in students and parents',
  public: 'Anyone',
};
const TYPE: Record<GrantRow['grantType'], string> = {
  unknown: 'Unknown right', owned: 'Owned', licensed: 'Licensed', written_permission: 'Written permission',
};
const STATE: Record<GrantRow['state'], { label: string; style: string }> = {
  current: { label: 'Current', style: 'border-correct bg-correct-tint text-correct' },
  not_yet: { label: 'Not started yet', style: 'border-ink bg-sun' },
  expired: { label: 'Expired', style: 'border-dashed border-ink bg-white text-ink-soft' },
  revoked: { label: 'Revoked', style: 'border-wrong bg-wrong-tint text-wrong' },
};

export default async function PaperPage({ params }: { params: { paperId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const paper = await getPaper(getAuthContext(), user, params.paperId);
  if (!paper) notFound();

  return (
    <AdminShell email={user.email} current="papers">
      <Link href="/admin/papers" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">
        Back to papers and rights
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">{paper.title}</h1>
      <p className="mt-1 text-base text-ink-soft">
        {paper.subject} · Primary {paper.grade.slice(1)} · {paper.year} {paper.season === 'spring' ? 'Spring' : 'Autumn'} ·{' '}
        {paper.editionLocale === 'id' ? 'Indonesian' : 'English'}{paper.isPracticePaper ? ' · practice paper' : ''}
      </p>

      <section aria-labelledby="status-heading" className="piece mt-6 p-5">
        <h2 id="status-heading" className="sr-only">What students see</h2>
        <p className="text-lg">
          {paper.questionCount === 0
            ? `${paper.studentsMaySee ? 'A current grant lets students see this paper' : 'No current grant lets students see this paper'}. It has no questions yet.`
            : paper.studentsMaySee
              ? `A current grant lets students see this paper. ${paper.publishedQuestions} of ${paper.questionCount} questions from it are published.`
              : `No current grant lets students see this paper, so none of its ${paper.questionCount} questions reach them, published or not.`}
        </p>
        <p className="mt-2 text-base text-ink-soft">The original PDF is never shown to students, whatever the grant says.</p>
      </section>

      <section aria-labelledby="grants-heading" className="mt-10">
        <h2 id="grants-heading" className="text-2xl">Grants</h2>
        <p className="mt-1 text-base text-ink-soft">Grants are never edited. To change one, revoke it and record a new one, so the history stays complete.</p>
        {paper.grants.length === 0 ? (
          <p className="mt-3 text-lg">No grants recorded. Until one is, this paper is for admins only.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {paper.grants.map((g) => (
              <li key={g.id} className={`flex flex-col gap-3 rounded-field border-2 px-4 py-3 sm:flex-row sm:justify-between ${g.state === 'current' ? 'border-ink bg-white' : 'border-dashed border-ink'}`}>
                <div className="flex flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-medium">{SCOPE[g.scope]}</span>
                    <span className={`rounded-btn border-2 px-2 py-0.5 text-sm font-medium ${STATE[g.state].style}`}>{STATE[g.state].label}</span>
                  </p>
                  <p className="text-base">
                    {TYPE[g.grantType]}{g.rightsHolder ? ` from ${g.rightsHolder}` : ''}
                    {g.validFrom || g.validTo ? ` · ${g.validFrom ? `from ${day(g.validFrom)}` : 'no start date'} ${g.validTo ? `until ${day(g.validTo)}` : 'with no end date'}` : ' · no dates'}
                  </p>
                  {g.notes && <p className="text-base text-ink-soft">Evidence: {g.notes}</p>}
                  <p className="text-sm text-ink-soft">
                    Recorded {when.format(g.recordedAt)}{g.recordedBy ? ` by ${g.recordedBy}` : ''}
                    {g.revokedAt ? ` · revoked ${when.format(g.revokedAt)}` : ''}
                  </p>
                </div>
                {!g.revokedAt && (
                  <div className="sm:w-72"><RevokeGrantForm paperId={paper.id} grantId={g.id} label={`${SCOPE[g.scope]}, ${STATE[g.state].label.toLowerCase()}, recorded ${when.format(g.recordedAt)}`} /></div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="record-heading" className="piece mt-10 p-5 sm:p-7">
        <h2 id="record-heading" className="mb-4 text-2xl">Record a grant</h2>
        <RecordGrantForm paperId={paper.id} />
      </section>
    </AdminShell>
  );
}
