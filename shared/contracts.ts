export type WorkflowStatus = 'queued' | 'running' | 'completed' | 'failed';
export type StageStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
export type ReviewStatus = 'draft' | 'approved' | 'rejected';
export type EvidenceType = 'fact' | 'inference';
export type ResearchSourceType = 'google-news-rss' | 'company-website' | 'public-announcement';
export type ResearchCollectionStatus = 'completed' | 'partial' | 'empty' | 'failed';

export interface ProspectInput {
  prospectName: string;
  companyName: string;
  jobDesignation: string;
  companyWebsite?: string;
  productOrService: string;
  valueProposition: string;
}

export interface ResearchSource {
  sourceId: string;
  url: string;
  title: string;
  sourceType: ResearchSourceType;
  publisher?: string;
  publishedAt?: string;
  retrievedAt: string;
  accessible: boolean;
  status: 'available' | 'empty' | 'unavailable';
  unavailableReason?: string;
  snippet?: string;
}

export interface ResearchFinding {
  findingId: string;
  sourceId: string;
  title: string;
  snippet: string;
  publishedAt?: string;
  evidenceType: EvidenceType;
  isStale: boolean;
  relevance: 'high' | 'medium' | 'low';
}

export interface BusinessSignal {
  signalId: string;
  summary: string;
  implication: string;
  evidenceIds: string[];
  evidenceType: EvidenceType;
  recency: 'recent' | 'dated' | 'unknown';
}

export interface SignalScore {
  selectedSignalId: string;
  score: number;
  productRelevance: number;
  roleRelevance: number;
  evidenceStrength: number;
  recency: number;
  explanation: string;
}

export interface EmailDraft {
  subject: string;
  opening: string;
  observation: string;
  valueProposition: string;
  callToAction: string;
  body: string;
  evidenceIds: string[];
  generationMode: 'ai' | 'deterministic-fallback';
}

export interface ValidationIssue {
  code: 'unsupported_claim' | 'stale_research' | 'source_inaccessible' | 'generic_message' | 'conflicting_evidence' | 'weak_evidence';
  severity: 'warning' | 'error';
  message: string;
  affectedEvidenceIds: string[];
}

export interface ValidationResult {
  isValid: boolean;
  isReviewReady: boolean;
  issues: ValidationIssue[];
  checkedClaimIds: string[];
  validatedAt: string;
}

export interface WorkflowError {
  stage: WorkflowStageName;
  code: string;
  message: string;
  retryable: boolean;
  occurredAt: string;
}

export type WorkflowStageName =
  | 'input-normalisation'
  | 'research-collection'
  | 'research-cleaning'
  | 'signal-extraction'
  | 'relevance-scoring'
  | 'personalisation'
  | 'validation'
  | 'persistence'
  | 'human-review';

export interface WorkflowStage {
  name: WorkflowStageName;
  status: StageStatus;
  startedAt?: string;
  completedAt?: string;
  output?: unknown;
  error?: WorkflowError;
}

export interface WorkflowRun {
  runId: string;
  prospect: ProspectInput;
  status: WorkflowStatus;
  createdAt: string;
  updatedAt: string;
  stages: WorkflowStage[];
  sources: ResearchSource[];
  findings: ResearchFinding[];
  signals: BusinessSignal[];
  selectedSignal?: BusinessSignal;
  score?: SignalScore;
  emailDraft?: EmailDraft;
  validation?: ValidationResult;
  reviewStatus: ReviewStatus;
  error?: WorkflowError;
  research?: ResearchCollectionResult;
}

export interface StageInput<T> {
  runId: string;
  payload: T;
}

export interface StageOutput<T> {
  runId: string;
  payload: T;
}

export interface ResearchCollectionResult {
  status: ResearchCollectionStatus;
  sources: ResearchSource[];
  findings: ResearchFinding[];
  collectedAt: string;
  message: string;
}
