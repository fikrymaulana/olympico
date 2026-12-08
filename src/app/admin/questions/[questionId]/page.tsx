import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AdminShell } from '@/components/admin/admin-shell';
import { QuestionEditor } from '@/components/admin/question-editor';
import { StatusActions } from '@/components/admin/status-actions';
import { STATUS_LABEL, STATUS_STYLE } from '@/components/admin/status';
import { getAuthContext, getCurrentUser } from '@/lib/auth/session';
import { allowedActions, getQuestionForEdit } from '@/lib/admin/questions';

export const metadata: Metadata = { title: 'Edit question · Olympico admin' };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const HISTORY_LABEL: Record<string, string> = {
  'question.update': 'Edited',
  'question.submit_for_review': 'Sent for review',
  'question.approve': 'Approved',
  'question.publish': 'Published',
  'question.withdraw': 'Withdrawn',
  'question.return_to_draft': 'Moved back to draft',
};

export default async function EditQuestionPage({ params }: { params: { questionId: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.role !== 'admin') redirect(user.role === 'student' ? '/student' : '/account');
  const q = await getQuestionForEdit(getAuthContext(), user, params.questionId);
  if (!q) notFound();
  // Remount the forms when the status changes, so a message about an earlier step does not linger.
  const lastStep = q.history.find((h) => h.action !== 'question.update');
  const editorKey = lastStep ? `${lastStep.action}-${lastStep.at.getTime()}` : 'none';

  return (
    <AdminShell email={user.email} current="questions">
      <Link href="/admin/questions" className="inline-flex min-h-[44px] items-center text-base font-medium underline decoration-2 underline-offset-4">
        Back to the question bank
      </Link>
      <h1 className="mt-2 text-3xl font-semibold">
        {q.subject} · Primary {q.grade.slice(1)}
      </h1>
      {q.sourcePaper && (
        <p className="mt-1 flex flex-wrap items-center gap-x-4 text-base">
          <span>{q.sourcePaper.title}{q.sourcePaper.position ? ` · ${q.sourcePaper.position}` : ''}</span>
          {q.sourcePaper.nextQuestionId ? (
            <Link href={`/admin/questions/${q.sourcePaper.nextQuestionId}`} className="inline-flex min-h-[44px] items-center font-medium underline decoration-2 underline-offset-4">
              Next question in this paper
            </Link>
          ) : (
            <span className="text-ink-soft">Last question in this paper</span>
          )}
        </p>
      )}
      <p className="mt-1 text-base text-ink-soft">
        Version {q.currentVersion}
        {q.isSample && ' · sample question written for development'}
        {q.type === 'numeric' && ' · number answer'}
      </p>

      {/* Phone order: status, content, history. Wide screens: content on the left, status and history on the right. */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <section aria-labelledby="status-heading" className="piece self-start p-5 lg:col-start-2 lg:row-start-1">
          <h2 id="status-heading" className="text-2xl">Status</h2>
          <p className="mt-3">
            <span className={`inline-block rounded-btn border-2 px-3 py-1 text-base font-medium ${STATUS_STYLE[q.status]}`}>{STATUS_LABEL[q.status]}</span>
          </p>
          <p className="mt-3 text-base">
            {q.status === 'published' ? 'Children can see this question.' : 'Children cannot see this question.'}
          </p>
          {q.withdrawnReason && q.status === 'withdrawn' && <p className="mt-2 text-base">Reason: {q.withdrawnReason}</p>}
          {q.sourcePaper && (
            <p className="mt-2 text-base">
              From {q.sourcePaper.title}.{' '}
              {q.sourcePaper.rightsForStudents ? 'A current rights grant lets students see it.' : 'No rights grant lets students see it yet, so it cannot be published.'}
            </p>
          )}
          <div className="mt-4">
            <StatusActions key={`${q.status}-${q.currentVersion}`} questionId={q.id} actions={allowedActions(q.status)} />
          </div>
        </section>

        <section aria-labelledby="edit-heading" className="piece p-5 sm:p-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <h2 id="edit-heading" className="mb-4 text-2xl">Content</h2>
          <QuestionEditor key={editorKey} question={q} published={q.status === 'published' || q.status === 'approved'} />
        </section>
        <section aria-labelledby="history-heading" className="piece self-start p-5 lg:col-start-2 lg:row-start-2">
          <h2 id="history-heading" className="text-2xl">History</h2>
          {q.history.length === 0 ? (
            <p className="mt-3 text-base">No admin changes yet.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-3">
              {q.history.map((h, i) => (
                <li key={i} className="text-base">
                  <span className="font-medium">{HISTORY_LABEL[h.action] ?? h.action}</span>
                  <span className="block text-sm text-ink-soft">{when.format(h.at)}{h.by ? ` · ${h.by}` : ''}</span>
                  {h.reason && <span className="block text-sm">Reason: {h.reason}</span>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
