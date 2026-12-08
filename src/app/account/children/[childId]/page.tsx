import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getChildProgress } from '@/lib/family/progress';

export const metadata: Metadata = { title: 'Child progress · Olympico' };
export const dynamic = 'force-dynamic';

const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const levelName = (level: string) => level[0].toUpperCase() + level.slice(1);
const STATUS: Record<string, string> = { completed: 'Finished', in_progress: 'Not finished', expired: 'Timed out', abandoned: 'Stopped' };

export default async function ChildProgressPage({ params }: { params: { childId: string } }) {
  const parent = await getCurrentUser();
  if (!parent) redirect('/signin');
  if (parent.role !== 'parent') redirect('/student');
  const progress = await getChildProgress(getAuthContext(), parent, params.childId);
  if (!progress) notFound();
  const { child } = progress;
  const hasPractice = progress.allTime.questionsAnswered > 0;

  return (
    <AuthShell
      title={`${child.firstName}'s progress`}
      intro={<p>Primary {child.grade.slice(1)}. Everything here comes from {child.firstName}&apos;s own practice in Olympico.</p>}
      footer={<Link href="/account" className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-2">Back to your account</Link>}
    >
      {!hasPractice ? (
        <p className="text-lg leading-relaxed">
          {child.firstName} hasn&apos;t answered any practice questions yet. Their progress will appear here after they practise.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          <section aria-labelledby="week-heading">
            <h2 id="week-heading" className="text-2xl">Last 7 days</h2>
            <p className="mt-2 text-lg leading-relaxed">
              {progress.lastSevenDays.questionsAnswered} question{progress.lastSevenDays.questionsAnswered === 1 ? '' : 's'} answered,{' '}
              {progress.lastSevenDays.correct} right, in {progress.lastSevenDays.sessions} practice session{progress.lastSevenDays.sessions === 1 ? '' : 's'}.
            </p>
            <p className="mt-1 text-base text-ink-soft">
              Since joining: {progress.allTime.questionsAnswered} answered, {progress.allTime.correct} right.
            </p>
          </section>

          <section aria-labelledby="review-heading">
            <h2 id="review-heading" className="text-2xl">Ready to review</h2>
            <p className="mt-2 text-lg leading-relaxed">
              {progress.reviewDue === 0
                ? 'Nothing is due for review right now.'
                : `${progress.reviewDue} question${progress.reviewDue === 1 ? ' is' : 's are'} due for review: ones answered wrongly or scheduled to come back. ${child.firstName} can practise them with "Questions I got wrong".`}
            </p>
          </section>

          {progress.levels.length > 0 && (
            <section aria-labelledby="level-heading">
              <h2 id="level-heading" className="text-2xl">Level in adaptive practice</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {progress.levels.map((l) => (
                  <li key={l.subject} className="text-lg">
                    {l.subject}: <span className="font-medium">{levelName(l.level)}</span>
                    {l.lastChange && (
                      <span className="block text-base text-ink-soft">
                        Moved from {levelName(l.lastChange.from)} to {levelName(l.lastChange.to)} after {l.lastChange.reason}.
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="topics-heading">
            <h2 id="topics-heading" className="text-2xl">Topics</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {progress.topics.map((t) => (
                <li key={`${t.subject}-${t.topic}`} className="flex flex-col rounded-field border-2 border-ink px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    <span className="text-lg font-medium">{t.topic}</span>{' '}
                    <span className="ml-1 text-base text-ink-soft">{t.subject}</span>
                  </span>
                  <span className="text-base">
                    {t.level ? `${levelName(t.level)} (${Math.round(t.score ?? 0)} of 100)` : `Not enough practice yet: ${t.attempts} of 5 answers`}
                  </span>
                </li>
              ))}
            </ul>
            <details className="mt-3">
              <summary className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">How the topic level is worked out</summary>
              <div className="mt-2 flex flex-col gap-2 text-base leading-relaxed">
                <p>
                  The level uses {child.firstName}&apos;s last 20 answers in a topic, from practice and finished mock exams: mostly how many were right, then how hard the
                  questions were, and how often they were answered without a hint. It needs at least 5 answers before it shows.
                </p>
                <p>
                  It is a rough, early guide, not a test result. It only covers the questions Olympico has, a few answers can swing it,
                  and it ignores speed so slower readers are not marked down. The method is provisional and has not been validated.
                </p>
              </div>
            </details>
          </section>

          <section aria-labelledby="sessions-heading">
            <h2 id="sessions-heading" className="text-2xl">Recent practice</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {progress.recentSessions.map((s) => (
                <li key={s.id} className="rounded-field border-2 border-ink px-4 py-3">
                  <p className="text-lg font-medium">{s.subject} · {s.mode}</p>
                  <p className="text-base text-ink-soft">
                    {dateTime.format(s.startedAt)} · {s.difficulty} · {STATUS[s.status] ?? s.status} · {s.correct} of {s.answered} right
                    {s.answered < s.total ? ` (${s.total - s.answered} not answered)` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </AuthShell>
  );
}
