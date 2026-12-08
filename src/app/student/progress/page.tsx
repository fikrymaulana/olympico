import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { getOwnProgress, type ChildProgress } from '@/lib/family/progress';
import { MASTERY_CONFIG } from '@/lib/learning/config';

export const metadata: Metadata = { title: 'Your progress · Olympico' };
export const dynamic = 'force-dynamic';

// Same levels as the parent view (ADR 0008), in words a 6 to 12 year old reads easily.
const LEVEL_WORDS: Record<string, string> = {
  novice: 'Just starting',
  beginner: 'Getting going',
  developing: 'Growing',
  proficient: 'Good',
  advanced: 'Strong',
  expert: 'Super strong',
};

const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function TopicRow({ topic }: { topic: ChildProgress['topics'][number] }) {
  if (topic.score === null || topic.level === null) {
    const more = Math.max(1, MASTERY_CONFIG.minimumAttempts - topic.attempts);
    return (
      <li className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className="text-lg font-medium">{topic.topic}</span>
        <span className="text-base text-ink-soft">Answer {plural(more, 'more question', 'more questions')} to see how you are doing</span>
      </li>
    );
  }
  const word = LEVEL_WORDS[topic.level] ?? topic.level;
  const score = Math.round(topic.score);
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-lg font-medium">{topic.topic}</span>
      <span className="flex items-center gap-3">
        <span
          role="img"
          aria-label={`${word}, ${score} out of 100`}
          className="relative block h-5 w-40 overflow-hidden rounded-field border-2 border-ink bg-white"
        >
          <span className="absolute inset-y-0 left-0 bg-sun" style={{ width: `${Math.max(4, Math.min(100, score))}%` }} />
        </span>
        <span className="min-w-[7.5rem] text-base font-medium" aria-hidden="true">{word}</span>
      </span>
    </li>
  );
}

export default async function StudentProgressPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'student') redirect('/account');
  const progress = await getOwnProgress(getAuthContext(), user);

  const header = (
    <header className="flex items-center justify-between py-6">
      <Link href="/student" className="inline-flex min-h-[44px] items-center font-display text-2xl font-semibold tracking-tight">Olympico</Link>
      <Link href="/student" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">Back to my subjects</Link>
    </header>
  );

  if (!progress || progress.allTime.questionsAnswered === 0) {
    return (
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 sm:px-8">
        {header}
        <main className="flex-1 pb-12 pt-4">
          <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Your <span className="highlight">progress</span></h1>
          <div className="piece mt-8 p-6">
            <p className="text-lg">You have not answered any practice questions yet. After you practise, you will see here how you are doing in each topic.</p>
            <Link href="/student" className="piece-press mt-5 inline-flex min-h-[52px] items-center bg-tangerine px-5 text-lg font-medium">Choose a subject to practise</Link>
          </div>
        </main>
      </div>
    );
  }

  const week = progress.lastSevenDays;
  const subjects = [...new Set(progress.topics.map((t) => t.subject))];

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 sm:px-8">
      {header}
      <main className="flex-1 pb-12 pt-4">
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Your <span className="highlight">progress</span></h1>

        <section aria-labelledby="week-heading" className="mt-8">
          <h2 id="week-heading" className="text-2xl">This week in practice</h2>
          {week.questionsAnswered === 0 ? (
            <p className="mt-2 text-lg">No practice in the last 7 days. Since you joined you have answered {plural(progress.allTime.questionsAnswered, 'question', 'questions')}.</p>
          ) : (
            <p className="mt-2 font-display text-3xl font-semibold leading-snug sm:text-4xl">
              {plural(week.questionsAnswered, 'question', 'questions')} answered, <span className="text-correct">{week.correct} right</span>
            </p>
          )}
        </section>

        <section aria-labelledby="review-heading" className="piece mt-8 p-5 sm:p-6">
          <h2 id="review-heading" className="text-2xl">Ready to review</h2>
          {progress.reviewDue === 0 ? (
            <p className="mt-2 text-lg">Nothing to review right now. Questions you get wrong come back here, so you can try them again.</p>
          ) : (
            <>
              <p className="mt-2 text-lg">
                {plural(progress.reviewDue, 'question is', 'questions are')} waiting: ones you got wrong in practice or a mock exam, and ones that are due to come back.
              </p>
              <Link href="/student/practice/new?mode=weak" className="piece-press mt-4 inline-flex min-h-[52px] items-center bg-tangerine px-5 text-lg font-medium">
                Practise {progress.reviewDue === 1 ? 'it' : 'them'} now
              </Link>
            </>
          )}
        </section>

        <section aria-labelledby="topics-heading" className="mt-12">
          <h2 id="topics-heading" className="text-2xl">Your topics</h2>
          <p className="mt-1 text-base text-ink-soft">This uses your last 20 answers in each topic, from practice and finished mock exams, so it changes as you go.</p>
          <ul className="mt-6 grid gap-x-6 gap-y-10">
            {subjects.map((subject) => (
              <li key={subject} className="relative pt-8">
                <span className={`subject-tab absolute left-4 top-0 ${subject === 'Mathematics' ? 'bg-maths' : 'bg-science'}`}>{subject}</span>
                <div className="piece px-5 py-2">
                  <ul className="divide-y-2 divide-dashed divide-ink">
                    {progress.topics.filter((t) => t.subject === subject).map((t) => <TopicRow key={t.topic} topic={t} />)}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recent-heading" className="mt-12">
          <h2 id="recent-heading" className="text-2xl">Your last practice</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {progress.recentSessions.slice(0, 5).map((s) => (
              <li key={s.id} className="text-lg">
                <span className="font-medium">{day.format(s.startedAt)}</span>{' '}
                <span className="block text-base text-ink-soft sm:ml-2 sm:inline">
                  {s.subject}: {s.correct} of {plural(s.answered, 'answer', 'answers')} right
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
