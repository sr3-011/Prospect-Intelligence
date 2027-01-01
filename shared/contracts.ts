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

export type SignalType =
  | 'market-expansion'
  | 'hiring'
  | 'leadership-change'
  | 'product-launch'
  | 'funding'
  | 'partnership'
  | 'operational-challenge'
  | 'technology-adoption'
  | 'acquisition'
  | 'strategic-initiative';

export type SignalExtractionStatus = 'completed' | 'partial' | 'empty' | 'failed';

export interface SignalEvidence {
  findingId: string;
  sourceId: string;
  sourceUrl: string;
  title: string;
  snippet: string;
  publishedAt?: string;
  evidenceType: 'fact';
}

export interface InferredStatement {
  statement: string;
  classification: 'inference';
  reasoning: string;
  evidenceIds: string[];
}

export interface BusinessSignal {
  signalId: string;
  signalType: SignalType;
  title: string;
  description: string;
  companyName: string;
  evidence: SignalEvidence[];
  sourceId: string;
  sourceUrl: string;
  publishedAt?: string;
  detectedAt: string;
  /** Deterministic evidence/event-fit heuristic (0-100), not probability or prospect-fit. */
  relevanceScore: number;
  /** Deterministic evidence-strength heuristic (0-100), not calibrated probability. */
  confidenceScore: number;
  businessImpact: InferredStatement;
  recommendedOpportunity: InferredStatement;
  classificationReason: string;
  isStale: boolean;
}

export interface SignalExtractionResult {
  status: SignalExtractionStatus;
  signals: BusinessSignal[];
  extractedAt: string;
  message: string;
}

export type SignalFitStatus = 'high-fit' | 'medium-fit' | 'low-fit' | 'insufficient-evidence';

export interface SignalComponentScores {
  businessProblemAlignment: number;
  productValuePropositionAlignment: number;
  signalRelevance: number;
  evidenceConfidence: number;
}

export interface SignalScore {
  signalId: string;
  overallScore: number;
  componentScores: SignalComponentScores;
  explanation: string;
  matchedProblem: string | null;
  suggestedOpportunity: string;
  evidenceReferences: SignalEvidence[];
  fitStatus: SignalFitStatus;
}

export interface SignalScoringResult {
  status: 'scored' | 'insufficient-evidence';
  scores: SignalScore[];
  strongestSignalId?: string;
  message: string;
}

export interface EmailDraft {
  subject: string;
  opening: string;
  observation: string;
  valueProposition: string;
  callToAction: string;
  body: string;
  evidenceIds: string[];
  personalisationBasis: string;
  usedSignalIds: string[];
  evidenceReferences: SignalEvidence[];
  generationStatus: 'personalized' | 'generic';
  generationMode: 'ai' | 'deterministic-fallback';
}

export interface EmailGenerationResult {
  status: 'generated' | 'insufficient-evidence';
  draft?: EmailDraft;
  message: string;
}

export type ClaimStatus = 'supported' | 'partially-supported' | 'unsupported' | 'unverifiable';

export interface EmailClaimAssessment {
  claimText: string;
  status: ClaimStatus;
  supportingEvidenceIds: string[];
  supportingSourceUrls: string[];
  explanation: string;
}

export type ClaimValidationStatus = 'supported' | 'partially-supported' | 'unsupported' | 'unverifiable';

export interface ValidationIssue {
  code: 'unsupported_claim' | 'stale_research' | 'source_inaccessible' | 'generic_message' | 'conflicting_evidence' | 'weak_evidence';
  severity: 'warning' | 'error';
  message: string;
  affectedEvidenceIds: string[];
}

export interface ValidationResult {
  isValid: boolean;
  isReviewReady: boolean;
  claims: EmailClaimAssessment[];
  totalClaims: number;
  supportedClaims: number;
  partiallySupportedClaims: number;
  unsupportedClaims: number;
  unverifiableClaims: number;
  validationStatus: ClaimValidationStatus;
  issues: ValidationIssue[];
  warnings: string[];
  checkedClaimIds: string[];
  validatedAt: string;
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewApproval {
  approvalId: string;
  runId: string;
  approvalStatus: ApprovalStatus;
  reviewedEmail: EmailDraft | null;
  validationStatus: ClaimValidationStatus | null;
  approvedAt?: string;
  updatedAt: string;
  reviewer?: string;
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
  signalExtraction?: SignalExtractionResult;
  selectedSignal?: BusinessSignal;
  signalScoring?: SignalScoringResult;
  emailDraft?: EmailDraft;
  emailGeneration?: EmailGenerationResult;
  validation?: ValidationResult;
  approval?: ReviewApproval;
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
