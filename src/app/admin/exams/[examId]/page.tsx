import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { ExamQuestionPicker, ExamSettingsForm, ExamStatusActions } from '@/components/admin/exam-forms';
import { EXAM_STATUS_LABEL, EXAM_STATUS_STYLE } from '@/components/admin/status';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { allowedExamActions, getExamForEdit, MAX_EXAM_QUESTIONS, type ExamDetail } from '@/lib/admin/exams';

export const metadata: Metadata = { title: 'Edit mock exam · Olympico admin' };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const HISTORY_LABEL: Record<string, string> = {
  'exam.create': 'Created',
  'exam.update_settings': 'Rules changed',
  'exam.set_questions': 'Questions changed',
  'exam.publish': 'Published',
  'exam.archive': 'Archived',
  'exam.return_to_draft': 'Moved back to draft',
  'exam.copy': 'Copied to a new draft',
};

const PAUSE_TEXT = (e: ExamDetail) =>
  e.pausePolicy === 'not_allowed' ? 'No pausing'
    : e.pausePolicy === 'unlimited' ? 'Pausing any time'
      : `Up to ${e.maxPauses} ${e.maxPauses === 1 ? 'pause' : 'pauses'}, ${e.pauseMinutesTotal} minutes in total`;

const REVIEW_TEXT = { score_only: 'Score only', answers: 'Score and right answers', answers_and_explanations: 'Score, right answers and explanations' };

export default async function EditExamPage({ params }: { params: { examId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const exam = await getExamForEdit(getAuthContext(), user, params.examId);
  if (!exam) notFound();
  // Remount the forms when the status changes, so messages from an earlier step do not linger.
  const formKey = exam.status;

  return (
    <AdminShell email={user.email} current="exams">
      <Link href="/admin/exams" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">
        Back to mock exams
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">{exam.title}</h1>
      <p className="mt-1 text-base text-ink-soft">{exam.subject} · Primary {exam.grade.slice(1)}</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <section aria-labelledby="status-heading" className="piece self-start p-5 lg:col-start-2 lg:row-start-1">
          <h2 id="status-heading" className="text-2xl">Status</h2>
          <p className="mt-3">
            <span className={`inline-block rounded-btn border-2 px-3 py-1 text-base font-medium ${EXAM_STATUS_STYLE[exam.status]}`}>{EXAM_STATUS_LABEL[exam.status]}</span>
          </p>
          <p className="mt-3 text-base">
            {exam.status === 'published' ? `Primary ${exam.grade.slice(1)} children can take this exam.` : 'Children cannot see this exam.'}
            {' '}
            {exam.timesStarted === 0 ? 'Nobody has started it.' : exam.timesStarted === 1 ? 'Started once.' : `Started ${exam.timesStarted} times.`}
          </p>
          {exam.status === 'draft' && exam.publishProblems.length > 0 && (
            <div className="mt-3 text-base">
              <p className="font-medium">Before publishing:</p>
              <ul className="mt-1 list-disc pl-5">
                {exam.publishProblems.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
          )}
          <div className="mt-4">
            <ExamStatusActions key={formKey} paperId={exam.id} actions={allowedExamActions(exam.status).filter((a) => a !== 'return_to_draft' || exam.timesStarted === 0)} />
          </div>
        </section>

        <div className="flex flex-col gap-8 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {exam.editable ? (
            <>
              <section aria-labelledby="rules-heading" className="piece p-5 sm:p-7">
                <h2 id="rules-heading" className="mb-4 text-2xl">Rules</h2>
                <ExamSettingsForm key={formKey} exam={exam} />
              </section>
              <section aria-labelledby="questions-heading" className="piece p-5 sm:p-7">
                <h2 id="questions-heading" className="mb-4 text-2xl">Questions</h2>
                <ExamQuestionPicker key={formKey} paperId={exam.id} selected={exam.selected} available={exam.available} max={MAX_EXAM_QUESTIONS} />
              </section>
            </>
          ) : (
            <section aria-labelledby="locked-heading" className="piece p-5 sm:p-7">
              <h2 id="locked-heading" className="text-2xl">Rules and questions</h2>
              <p className="mt-2 text-base">
                {exam.timesStarted > 0
                  ? 'This exam is fixed because children have started it. Make a copy to build a changed version.'
                  : 'This exam is fixed while it is published or archived. Move it back to draft to change it, or make a copy.'}
              </p>
              <dl className="mt-4 grid gap-x-6 gap-y-2 text-base sm:grid-cols-[auto_1fr]">
                <dt className="font-medium">Timer</dt>
                <dd>{exam.timerMode === 'countdown' ? `${exam.durationMinutes} minutes` : 'No time limit'}</dd>
                <dt className="font-medium">Pausing</dt>
                <dd>{PAUSE_TEXT(exam)}</dd>
                <dt className="font-medium">After the exam</dt>
                <dd>{REVIEW_TEXT[exam.reviewMode]}</dd>
              </dl>
              <h3 className="mt-6 text-xl">Questions ({exam.selected.length})</h3>
              <ol className="mt-3 flex list-decimal flex-col gap-2 pl-6 text-base">
                {exam.selected.map((q) => (
                  <li key={q.id}>
                    {q.stem}
                    {!q.visibleToStudents && <span className="ml-2 text-sm font-medium text-wrong">Not published to students</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <section aria-labelledby="history-heading" className="piece self-start p-5 lg:col-start-2 lg:row-start-2">
          <h2 id="history-heading" className="text-2xl">History</h2>
          {exam.history.length === 0 ? (
            <p className="mt-3 text-base">No admin changes recorded. Sample exams are created by the seed script.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-3">
              {exam.history.map((h, i) => (
                <li key={i} className="text-base">
                  <span className="font-medium">{HISTORY_LABEL[h.action] ?? h.action}</span>
                  <span className="block text-sm text-ink-soft">{when.format(h.at)}{h.by ? ` · ${h.by}` : ''}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
