import type { ProspectInput, ResearchFinding, ResearchSource } from '../../../shared/contracts';
import { extractBusinessSignals } from '../../../shared/signal-extraction';
import type { ReviewEnvelope } from '@/services/review-session';

export type SyntheticScenario = 'valid-signal' | 'no-signal';

const prospect: ProspectInput = {
  prospectName: 'Maya Chen',
  jobDesignation: 'VP Operations',
  companyName: 'Contoso Cargo',
  productOrService: 'Delivery workflow automation',
  valueProposition: 'Automate same-day delivery operations and partner coordination',
};

const STORIES: Record<SyntheticScenario, { title: string; snippet: string }> = {
  'valid-signal': {
    title: 'Contoso Cargo launches a same-day delivery service',
    snippet: 'Contoso Cargo launched the same-day delivery service with regional partner operations in four cities.',
  },
  'no-signal': {
    title: 'Contoso Cargo featured in a roundup of regional logistics brands',
    snippet: 'The roundup describes the history of several regional logistics brands.',
  },
};

/** Fictional research passed through the real M4 extractor. It never touches the webhook or live results. */
export function createSyntheticReview(scenario: SyntheticScenario, now = new Date()): ReviewEnvelope {
  const collectedAt = now.toISOString();
  const publishedAt = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const story = STORIES[scenario];
  const sources: ResearchSource[] = [{
    sourceId: 'synthetic_source_1',
    url: `https://news.example/synthetic/${scenario}`,
    title: story.title,
    sourceType: 'public-announcement',
    publisher: 'Synthetic demo source',
    publishedAt,
    retrievedAt: collectedAt,
    accessible: true,
    status: 'available',
    snippet: story.snippet,
  }];
  const findings: ResearchFinding[] = [{
    findingId: 'synthetic_finding_1',
    sourceId: 'synthetic_source_1',
    ...story,
    publishedAt,
    evidenceType: 'fact',
    isStale: false,
    relevance: 'high',
  }];
  const signalExtraction = extractBusinessSignals({
    companyName: prospect.companyName, findings, sources, detectedAt: collectedAt, researchStatus: 'completed',
  });

  return {
    origin: 'synthetic-demo',
    payload: {
      success: true,
      run_id: `synthetic_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      status: 'synthetic',
      prospect,
      current_stage: 'signal-extraction',
      message: 'SYNTHETIC DEMO DATA',
      created_at: collectedAt,
      research: { status: 'completed', sources, findings, collectedAt, message: 'SYNTHETIC DEMO DATA' },
      signals: signalExtraction.signals,
      signalExtraction,
    },
  };
}
