import { extractBusinessSignals } from '../../../shared/signal-extraction';
import type { BusinessSignal } from '../../../shared/contracts';
import type { ProspectWebhookSuccess } from '@/services/prospect-webhook';

export interface ReviewEnvelope {
  origin: 'live' | 'synthetic-demo';
  payload: ProspectWebhookSuccess;
}

const CURRENT_REVIEW_KEY = 'zamp-current-review';
const listeners = new Set<() => void>();

/** sessionStorage keeps each tab on its own run; localStorage lets the last run survive a browser restart. */
export function saveReviewEnvelope(envelope: ReviewEnvelope): void {
  const serialised = JSON.stringify(envelope);
  window.sessionStorage.setItem(CURRENT_REVIEW_KEY, serialised);
  window.localStorage.setItem(CURRENT_REVIEW_KEY, serialised);
  listeners.forEach((listener) => listener());
}

export function readStoredReview(): string | null {
  try {
    return window.sessionStorage.getItem(CURRENT_REVIEW_KEY) ?? window.localStorage.getItem(CURRENT_REVIEW_KEY);
  } catch {
    return null;
  }
}

export function subscribeToReview(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function parseReviewEnvelope(stored: string | null): ReviewEnvelope | null {
  try {
    const envelope = stored ? JSON.parse(stored) as ReviewEnvelope : null;
    if (!envelope?.payload?.run_id || !envelope.payload.prospect) return null;
    const { research } = envelope.payload;
    const validResearch = Array.isArray(research?.findings) && Array.isArray(research?.sources);
    return validResearch ? envelope : { ...envelope, payload: { ...envelope.payload, research: undefined } };
  } catch {
    return null;
  }
}

/** Uses M4 webhook signals; an M3-only response with research is classified by the same shared M4 extractor. */
export function signalsForRun(payload: ProspectWebhookSuccess): BusinessSignal[] {
  const { research } = payload;
  if (!research) return [];
  return payload.signals ?? payload.signalExtraction?.signals ?? extractBusinessSignals({
    companyName: payload.prospect.companyName,
    findings: research.findings,
    sources: research.sources,
    researchStatus: research.status,
  }).signals;
}
