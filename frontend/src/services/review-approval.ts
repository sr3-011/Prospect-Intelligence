import type { ReviewApproval } from '../../../shared/contracts';

const storageKey = (runId: string) => `zamp-review-approval:${runId}`;

export function loadReviewApproval(runId: string): ReviewApproval | null {
  try {
    const stored = window.localStorage.getItem(storageKey(runId));
    return stored ? JSON.parse(stored) as ReviewApproval : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses storage, so the reviewer can be told the decision was not kept. */
export function saveReviewApproval(approval: ReviewApproval): boolean {
  try {
    window.localStorage.setItem(storageKey(approval.runId), JSON.stringify(approval));
    return true;
  } catch {
    return false;
  }
}
