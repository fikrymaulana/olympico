import type { PublicationStatus, TransitionAction } from '@/lib/admin/questions';

export const STATUS_LABEL: Record<PublicationStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  published: 'Published',
  withdrawn: 'Withdrawn',
};

// Published is the only state children see, so it alone gets a filled marker.
export const STATUS_STYLE: Record<PublicationStatus, string> = {
  draft: 'border-dashed border-ink bg-white',
  in_review: 'border-ink bg-sun',
  approved: 'border-ink bg-white',
  published: 'border-correct bg-correct-tint text-correct',
  withdrawn: 'border-wrong bg-wrong-tint text-wrong',
};

export const ACTION_LABEL: Record<TransitionAction, string> = {
  submit_for_review: 'Send for review',
  approve: 'Approve',
  publish: 'Publish to students',
  withdraw: 'Withdraw from students',
  return_to_draft: 'Move back to draft',
};

export const EXAM_STATUS_LABEL: Record<'draft' | 'published' | 'archived', string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

export const EXAM_STATUS_STYLE: Record<'draft' | 'published' | 'archived', string> = {
  draft: 'border-dashed border-ink bg-white',
  published: 'border-correct bg-correct-tint text-correct',
  archived: 'border-ink bg-white text-ink-soft',
};
