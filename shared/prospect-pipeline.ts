import type {
  BusinessSignal,
  ClaimStatus,
  EmailClaimAssessment,
  EmailDraft,
  EmailGenerationResult,
  ProspectInput,
  ResearchFinding,
  ResearchSource,
  ReviewApproval,
  SignalEvidence,
  SignalScore,
  SignalScoringResult,
  SignalType,
  ValidationIssue,
  ValidationResult,
} from './contracts';

export const FIT_WEIGHTS = {
  businessProblemAlignment: 0.35,
  productValuePropositionAlignment: 0.30,
  signalRelevance: 0.20,
  evidenceConfidence: 0.15,
} as const;

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'into',
  'is', 'it', 'of', 'on', 'or', 'our', 'the', 'their', 'this', 'to', 'we', 'with',
]);

const SHORT_BUSINESS_TERMS = new Set(['ai', 'hr', 'ml']);

/** Light suffix stripping so that e.g. "automate"/"automation" and "launches"/"launched" match. */
function stem(word: string): string {
  if (/\d/.test(word)) return word;
  const singular = word.replace(/ies$/, 'y');
  const stripped = singular.replace(/(?:ions?|ing|ed|es|s|e)$/, '');
  return stripped.length >= 4 ? stripped : singular;
}

/** Maps each comparable stem to the word the user or source actually wrote. */
function termMap(value: string): Map<string, string> {
  const words = value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Map(words
    .filter((word) => (word.length > 2 || SHORT_BUSINESS_TERMS.has(word)) && !STOP_WORDS.has(word))
    .map((word) => [stem(word), word]));
}

function terms(value: string): Set<string> {
  return new Set(termMap(value).keys());
}

function overlapScore(query: string, context: string): number {
  const queryTerms = terms(query);
  if (!queryTerms.size || !context.trim()) return 0;
  const contextTerms = terms(context);
  const matches = [...queryTerms].filter((term) => contextTerms.has(term)).length;
  return Math.round((matches / queryTerms.size) * 100);
}

export function isHttpUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function validEvidence(signal: BusinessSignal): SignalEvidence[] {
  return signal.evidence.filter((reference) => Boolean(reference.findingId && reference.sourceId && isHttpUrl(reference.sourceUrl)));
}

/**
 * Rejects events that the source credits to someone else, e.g. "Acme shares fall after RailCo raises $5m".
 * M4 records the matched event phrase in classificationReason; signals without one are left alone.
 */
function eventBelongsToCompany(signal: BusinessSignal): boolean {
  const phrase = signal.classificationReason.match(/event phrase "(.+?)" and the company/)?.[1]?.toLowerCase();
  if (!phrase) return true;
  const company = signal.companyName.trim().toLowerCase();
  const sentences = [signal.title, signal.description].flatMap(splitSentences).filter((text) => text.toLowerCase().includes(phrase));
  return !sentences.length || sentences.some((text) => {
    const beforeEvent = text.slice(0, text.toLowerCase().indexOf(phrase));
    const companyIndex = beforeEvent.toLowerCase().lastIndexOf(company);
    const gap = companyIndex >= 0 ? beforeEvent.slice(companyIndex + company.length) : '';
    // A connector followed by a capitalised name introduces a different actor.
    return !/\b(?:[Aa]fter|[Aa]mid|[Aa]s|[Ff]ollowing|[Ww]hen|[Ss]ince|[Bb]ecause)\s+\p{Lu}/u.test(gap);
  });
}

function clampScore(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}

function fitStatus(score: number): SignalScore['fitStatus'] {
  if (score >= 70) return 'high-fit';
  if (score >= 45) return 'medium-fit';
  return 'low-fit';
}

export function scoreProspectSignals(
  prospect: ProspectInput,
  signals: BusinessSignal[],
): SignalScoringResult {
  const uniqueSignals = [...new Map(signals.map((signal) => [signal.signalId, signal])).values()]
    .filter((signal) => validEvidence(signal).length > 0 && eventBelongsToCompany(signal));

  if (!uniqueSignals.length) {
    return {
      status: 'insufficient-evidence',
      scores: [],
      message: signals.length
        ? 'The detected signals lack a usable source link or describe another company\'s event.'
        : 'No business signals were detected; prospect fit cannot be scored.',
    };
  }

  const scores = uniqueSignals.map((signal): SignalScore => {
    const evidenceReferences = validEvidence(signal);
    const researchText = [
      signal.title,
      signal.description,
      evidenceReferences.map((item) => `${item.title} ${item.snippet}`).join(' '),
    ].join(' ');
    const opportunityText = [signal.recommendedOpportunity.statement, signal.businessImpact.statement].join(' ');
    const problemAlignment = overlapScore(prospect.valueProposition, researchText);
    const solutionAlignment = overlapScore(
      `${prospect.productOrService} ${prospect.valueProposition}`,
      `${researchText} ${opportunityText}`,
    );
    const signalRelevance = clampScore(signal.relevanceScore);
    const evidenceConfidence = clampScore(signal.confidenceScore);
    const overallScore = Math.round(
      FIT_WEIGHTS.businessProblemAlignment * problemAlignment +
      FIT_WEIGHTS.productValuePropositionAlignment * solutionAlignment +
      FIT_WEIGHTS.signalRelevance * signalRelevance +
      FIT_WEIGHTS.evidenceConfidence * evidenceConfidence,
    );
    const researchTerms = terms(researchText);
    const matchedTerms = [...termMap(prospect.valueProposition)]
      .filter(([term]) => researchTerms.has(term))
      .map(([, word]) => word);

    return {
      signalId: signal.signalId,
      overallScore,
      componentScores: {
        businessProblemAlignment: problemAlignment,
        productValuePropositionAlignment: solutionAlignment,
        signalRelevance,
        evidenceConfidence,
      },
      explanation: `Weighted deterministic fit: problem ${problemAlignment}×35%, solution ${solutionAlignment}×30%, signal evidence relevance ${signalRelevance}×20%, evidence confidence ${evidenceConfidence}×15%. This is a heuristic, not a probability.`,
      matchedProblem: matchedTerms.length ? `Shared terms: ${matchedTerms.join(', ')}` : null,
      suggestedOpportunity: signal.recommendedOpportunity.statement,
      evidenceReferences,
      fitStatus: fitStatus(overallScore),
    };
  }).sort((left, right) => right.overallScore - left.overallScore || left.signalId.localeCompare(right.signalId));

  return {
    status: 'scored',
    scores,
    strongestSignalId: scores[0]?.signalId,
    message: `Scored ${scores.length} evidence-backed signal${scores.length === 1 ? '' : 's'}; strongest fit is ${scores[0]?.fitStatus ?? 'unavailable'}.`,
  };
}

function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function splitSentences(value: string): string[] {
  return value.split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean);
}

/** Hedged business opportunity per signal type. These are possibilities, never stated as company facts. */
const OPPORTUNITY_BY_SIGNAL: Record<SignalType, string> = {
  'market-expansion': 'An expansion like this may add coordination work across locations, teams and partners.',
  hiring: 'Hiring like this may put extra load on onboarding and day-to-day coordination.',
  'leadership-change': 'A leadership change like this may prompt a fresh look at priorities and ways of working.',
  'product-launch': 'A launch like this may add operational work behind the scenes while volumes are still settling.',
  funding: 'Funding like this may bring forward decisions about which processes to scale first.',
  partnership: 'A partnership like this may create new handoffs between teams and systems.',
  'operational-challenge': 'A situation like this may leave teams handling more exceptions by hand.',
  'technology-adoption': 'A technology change like this may be a natural moment to revisit surrounding workflows.',
  acquisition: 'A transaction like this may create integration work across processes and systems.',
  'strategic-initiative': 'An initiative like this may depend on operational capacity that is easy to overlook.',
};

const CALL_TO_ACTION = 'Would you be open to a 15-minute call next week to compare notes?';
const ASSUMPTION_NOTE = 'I do not know how it affects your own priorities, so please read that as a question rather than an assumption.';
const OPTIONAL_LINES = [
  'If that overlaps with something your team is working on, I would be glad to walk through where it could fit and, just as usefully, where it would not.',
  'If it is not relevant right now, a one-line reply is just as helpful.',
];

function endSentence(value: string): string {
  const trimmed = value.trim();
  return /[.!?…]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Fixed wording plus user-entered prospect and offering fields. None of it is a researched company fact. */
function emailWording(prospect: ProspectInput) {
  return {
    opening: `Hi ${prospect.prospectName.trim()},`,
    context: `I am writing to you as ${prospect.jobDesignation.trim()} at ${prospect.companyName.trim()} because I came across this public update:`,
    offer: `We offer ${endSentence(prospect.productOrService)}`,
  };
}

function subjectFor(prospect: ProspectInput, signalType: SignalType): string {
  return `${prospect.companyName.trim()}: a question about the reported ${signalType.replaceAll('-', ' ')}`;
}

/** Quotes the headline, or the source sentence naming the company when the headline does not. */
function observationFrom(evidence: SignalEvidence, companyName: string): string {
  const company = normaliseClaim(companyName);
  if (normaliseClaim(evidence.title).includes(company)) return evidence.title.trim();
  const sentence = splitSentences(evidence.snippet.replace(/(?:&nbsp;|\s)+/g, ' ')).find((part) => normaliseClaim(part).includes(company));
  return sentence && countWords(sentence) <= 45 ? sentence : evidence.title.trim();
}

export function generatePersonalizedEmail(
  prospect: ProspectInput,
  scoring: SignalScoringResult,
  signals: BusinessSignal[],
): EmailGenerationResult {
  const strongestScore = scoring.scores.find((item) => item.signalId === scoring.strongestSignalId);
  const signal = signals.find((item) => item.signalId === scoring.strongestSignalId);
  const evidence = strongestScore?.evidenceReferences[0];
  const required = [prospect.prospectName, prospect.companyName, prospect.jobDesignation, prospect.productOrService, prospect.valueProposition];

  if (scoring.status !== 'scored' || !strongestScore || !signal || !evidence || required.some((value) => !value?.trim())) {
    return {
      status: 'insufficient-evidence',
      message: 'A personalized draft was not generated because an evidence-backed signal or required prospect/offering information is missing.',
    };
  }

  const wording = emailWording(prospect);
  const observation = observationFrom(evidence, prospect.companyName);
  const compose = (valueProposition: string, optionalLines: string[]) => [
    wording.opening,
    '',
    wording.context,
    `“${observation}”`,
    '',
    `${OPPORTUNITY_BY_SIGNAL[signal.signalType]} ${ASSUMPTION_NOTE}`,
    '',
    `${wording.offer} In short: ${endSentence(valueProposition)}`,
    ...(optionalLines.length ? ['', optionalLines.join(' ')] : []),
    '',
    CALL_TO_ACTION,
    '',
    'Best,',
    '[Your name]',
  ].join('\n');

  // Fit the 100-150 word target: drop optional lines first, then shorten the seller's own text.
  const fullValue = prospect.valueProposition.trim().replace(/\s+/g, ' ');
  let valueProposition = fullValue;
  let body = compose(valueProposition, OPTIONAL_LINES);
  for (let keep = OPTIONAL_LINES.length - 1; countWords(body) > 150 && keep >= 0; keep -= 1) {
    body = compose(valueProposition, OPTIONAL_LINES.slice(0, keep));
  }
  const excess = countWords(body) - 150;
  if (excess > 0) {
    const words = fullValue.split(' ');
    valueProposition = `${words.slice(0, Math.max(8, words.length - excess)).join(' ').replace(/[,;:.]+$/, '')}…`;
    body = compose(valueProposition, []);
  }

  if (countWords(body) < 100 || countWords(body) > 150) {
    return {
      status: 'insufficient-evidence',
      message: `Draft unavailable: the supplied text produced ${countWords(body)} words and the target is 100–150. Shorten the designation or product description.`,
    };
  }

  const evidenceReferences = strongestScore.evidenceReferences;
  const draft: EmailDraft = {
    subject: subjectFor(prospect, signal.signalType),
    opening: wording.opening,
    observation,
    valueProposition,
    callToAction: CALL_TO_ACTION,
    body,
    evidenceIds: evidenceReferences.map((reference) => reference.findingId),
    personalisationBasis: `Based on signal “${signal.title}” and its linked public evidence.`,
    usedSignalIds: [signal.signalId],
    evidenceReferences,
    generationStatus: 'personalized',
    generationMode: 'deterministic-fallback',
  };

  return { status: 'generated', draft, message: 'Deterministic evidence-linked draft prepared for human review.' };
}

function normaliseClaim(value: string): string {
  return value.toLowerCase().replace(/&nbsp;/g, ' ').replace(/n[’']t\b/g, ' not').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Whole-word containment, so "raises 5" does not match "raises 50". */
function containsPhrase(text: string, phrase: string): boolean {
  return Boolean(phrase) && ` ${text} `.includes(` ${phrase} `);
}

const HEDGE = /\b(?:may|might|could|possibly|perhaps|whether|do not know|don[’']t know|do not want to assume|don[’']t want to assume|not a verified claim)\b/i;
const COURTESY = /^(?:i\b|i[’']|happy to\b|glad to\b|looking forward\b|thanks\b|thank you\b|please\b|let me know\b|if\b)/i;
const ABOUT_RECIPIENT = /\b(?:you[’'](?:ve|re)|you (?:are|have|were|had|\w+ed|grew|lost|won|cut)|your (?!thoughts|view|perspective|availability|calendar|time|reply|team is working on)\w+)\b/i;
const SUBJECT_FILLER = new Set(['question', 'questions', 'idea', 'ideas', 'quick', 'intro', 'introduction', 'hello', 'about', 'regarding', 're', 'thought', 'thoughts', 'chat', 'call', 's']);

interface ExtractedClaim {
  text: string;
  /** Statements about the sender cannot be checked against research on the prospect. */
  aboutSender: boolean;
}

/**
 * Finds the statements that need evidence. Only the generator's exact wording and the user's own
 * prospect/offering input are exempt; any reworded or added declarative sentence is checked.
 */
function extractClaims(draft: EmailDraft, prospect: ProspectInput, signals: BusinessSignal[]): ExtractedClaim[] {
  const company = normaliseClaim(prospect.companyName);
  const seller = [prospect.productOrService, prospect.valueProposition].map(normaliseClaim);
  const wording = emailWording(prospect);
  const exempt = new Set([
    wording.opening, wording.context, wording.offer, ASSUMPTION_NOTE, CALL_TO_ACTION, ...OPTIONAL_LINES, 'Best,', '[Your name]',
  ].flatMap(splitSentences).map(normaliseClaim));

  const mentionsCompany = (text: string) => containsPhrase(normaliseClaim(text), company);
  // Numbers, the company name or a statement about the recipient always need evidence.
  const isSpecific = (text: string) => /\d/.test(text) || mentionsCompany(text) || ABOUT_RECIPIENT.test(text);
  const claims: string[] = [];

  const usedSignals = signals.filter((signal) => draft.usedSignalIds?.includes(signal.signalId));
  const subject = draft.subject.trim();
  const generatedSubject = usedSignals.some((signal) => normaliseClaim(subjectFor(prospect, signal.signalType)) === normaliseClaim(subject));
  const allowedSubjectTerms = new Set([company, ...seller, normaliseClaim(prospect.jobDesignation), normaliseClaim(prospect.prospectName)].flatMap((text) => text.split(' ')));
  const subjectHasContent = normaliseClaim(subject).split(' ')
    .some((word) => word && !STOP_WORDS.has(word) && !SUBJECT_FILLER.has(word) && !allowedSubjectTerms.has(word));
  if (subject && !generatedSubject && subjectHasContent && isSpecific(subject)) claims.push(subject);

  for (const line of splitSentences(draft.body)) {
    const sentence = line.replace(/^[“"']|[”"']$/g, '').trim();
    const normalised = normaliseClaim(sentence);
    if (!normalised || exempt.has(normalised)) continue;
    if (/^(?:hi|hello|dear)\b[^.!?\d]{0,60},$/i.test(sentence)) continue;
    if (/^(?:best|regards|kind regards|best regards|thanks|sincerely),?$/i.test(sentence)) continue;
    const sellerText = normalised.replace(/^in short /, '');
    if (!mentionsCompany(sentence) && seller.some((text) => containsPhrase(text, sellerText))) continue;

    const isSoft = (text: string) => HEDGE.test(text) || text.endsWith('?') || COURTESY.test(text);
    if (!isSoft(sentence)) {
      claims.push(sentence);
      continue;
    }
    // A soft sentence must not smuggle in a fact: "Acme lost 40% of revenue and may hire."
    for (const clause of sentence.split(/,\s+|;\s+|\s+(?:and|but|while|because|since|after|given that|now that)\s+/i)) {
      const hedged = HEDGE.test(clause) && !/\d/.test(clause);
      if (!hedged && isSpecific(clause)) claims.push(clause);
    }
  }

  return [...new Set(claims)].map((text) => ({
    text,
    aboutSender: /^(?:we|our|i)\b/i.test(text) && !mentionsCompany(text) && !ABOUT_RECIPIENT.test(text),
  }));
}

const CLAIM_IGNORED_WORDS = new Set(['i', 'saw', 'noticed', 'read', 'that', 'has', 'have', 'you', 'your', 'congratulations', 'congrats', 's', 've', 're', 'm']);
const QUALIFIERS = /^(?:plan(?:s|ned|ning)?|may|might|could|consider(?:s|ed|ing)?|propos(?:e|es|ed|al)|expect(?:s|ed)?|rumou?r(?:s|ed)?|reportedly|talks|aims?|likely|seeks?|unlikely)$/;
const NEGATIONS = /^(?:no|not|never|without|denies|denied|deny|cancels|cancelled|canceled|halts|halted)$/;
const STATUS_RANK: Record<ClaimStatus, number> = { supported: 3, 'partially-supported': 2, unsupported: 1, unverifiable: 0 };

function claimTokens(normalised: string): string[] {
  return normalised.split(' ').filter((word) => word && !STOP_WORDS.has(word) && !CLAIM_IGNORED_WORDS.has(word));
}

/** Compares one claim with one evidence passage. Word order, numbers, negation and qualifiers all matter. */
function compareClaim(claim: string, passage: string, companyTerms: Set<string>): { status: ClaimStatus; overlap: number } {
  const claimWords = claimTokens(claim);
  const passageWords = claimTokens(passage);
  const passageStems = passageWords.map(stem);
  const specific = claimWords.filter((word) => !companyTerms.has(stem(word)));
  if (!specific.length) return { status: 'unsupported', overlap: 0 };
  const matched = specific.filter((word) => passageStems.includes(stem(word)));
  const overlap = matched.length / specific.length;

  const differs = (pattern: RegExp) => claimWords.some((word) => pattern.test(word)) !== passageWords.some((word) => pattern.test(word));
  const inventedNumber = specific.some((word) => /\d/.test(word) && !passageWords.includes(word));
  if (inventedNumber || overlap < 0.6 || differs(NEGATIONS)) return { status: 'unsupported', overlap };

  let cursor = 0;
  for (const word of passageStems) if (cursor < claimWords.length && word === stem(claimWords[cursor])) cursor += 1;
  const sameOrder = cursor === claimWords.length || containsPhrase(passage, claim);
  return { status: overlap === 1 && sameOrder && !differs(QUALIFIERS) ? 'supported' : 'partially-supported', overlap };
}

function assessClaim({ text, aboutSender }: ExtractedClaim, companyName: string, findings: ResearchFinding[], sources: ResearchSource[]): EmailClaimAssessment {
  const noEvidence = (status: ClaimStatus, explanation: string): EmailClaimAssessment =>
    ({ claimText: text, status, supportingEvidenceIds: [], supportingSourceUrls: [], explanation });
  if (aboutSender) {
    return noEvidence('unverifiable', 'This is a statement about the sender, not in the supplied offering. Prospect research cannot verify it.');
  }

  const usable = findings.flatMap((finding) => {
    const source = sources.find((candidate) => candidate.sourceId === finding.sourceId);
    const accessible = source?.accessible && source.status === 'available' && isHttpUrl(source.url);
    return source && accessible && finding.evidenceType === 'fact' ? [{ finding, source }] : [];
  });
  if (!usable.length) return noEvidence('unverifiable', 'No accessible research findings are available, so this claim cannot be verified.');

  const claim = normaliseClaim(text);
  const companyTerms = new Set([...terms(companyName)]);
  const best = usable.flatMap(({ finding, source }) =>
    [finding.title, finding.snippet, ...splitSentences(finding.title), ...splitSentences(finding.snippet)]
      .map(normaliseClaim)
      .filter(Boolean)
      .map((passage) => ({ finding, source, ...compareClaim(claim, passage, companyTerms) })),
  ).sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status] || b.overlap - a.overlap)[0];

  if (!best || best.status === 'unsupported') {
    return noEvidence('unsupported', 'No accessible research finding supports this claim as worded. Correct or remove it.');
  }
  return {
    claimText: text,
    status: best.status,
    supportingEvidenceIds: [best.finding.findingId],
    supportingSourceUrls: [best.source.url],
    explanation: best.status === 'supported'
      ? `Directly supported by “${best.finding.title}”.`
      : `Only partly matches “${best.finding.title}”. Check the added, reordered or more certain wording.`,
  };
}

export function validateEmailClaims(
  draft: EmailDraft,
  prospect: ProspectInput,
  findings: ResearchFinding[],
  sources: ResearchSource[],
  validatedAt = new Date().toISOString(),
  signals: BusinessSignal[] = [],
): ValidationResult {
  const claims = extractClaims(draft, prospect, signals)
    .map((claim) => assessClaim(claim, prospect.companyName, findings, sources));
  const count = (status: ClaimStatus) => claims.filter((claim) => claim.status === status).length;
  const unsupportedClaims = count('unsupported');
  const partiallySupportedClaims = count('partially-supported');
  const unverifiableClaims = count('unverifiable');
  const supportedClaims = count('supported');
  const validationStatus: ClaimStatus = unsupportedClaims > 0
    ? 'unsupported'
    : partiallySupportedClaims > 0
      ? 'partially-supported'
      : unverifiableClaims > 0 || claims.length === 0
        ? 'unverifiable'
        : 'supported';
  const hasContent = Boolean(draft.subject.trim() && draft.body.trim());
  const isReviewReady = hasContent && validationStatus === 'supported';
  const staleIds = findings
    .filter((finding) => finding.isStale && claims.some((claim) => claim.supportingEvidenceIds.includes(finding.findingId)))
    .map((finding) => finding.findingId);

  const warnings: string[] = [];
  if (!hasContent) warnings.push('Subject and body are both required before approval.');
  if (validationStatus !== 'supported') warnings.push(`Claim validation status is ${validationStatus}; approval is blocked until every factual claim is supported.`);
  if (staleIds.length) warnings.push('Supporting research is out of date. Confirm it is still accurate before approving.');

  const issueCode: Record<ClaimStatus, ValidationIssue['code']> = {
    supported: 'weak_evidence', 'partially-supported': 'weak_evidence', unverifiable: 'weak_evidence', unsupported: 'unsupported_claim',
  };
  const issues: ValidationIssue[] = claims.filter((claim) => claim.status !== 'supported').map((claim) => ({
    code: issueCode[claim.status],
    severity: 'error',
    message: claim.explanation,
    affectedEvidenceIds: claim.supportingEvidenceIds,
  }));
  if (staleIds.length) {
    issues.push({ code: 'stale_research', severity: 'warning', message: 'A supporting finding is marked stale.', affectedEvidenceIds: staleIds });
  }

  return {
    isValid: validationStatus === 'supported',
    isReviewReady,
    claims,
    totalClaims: claims.length,
    supportedClaims,
    partiallySupportedClaims,
    unsupportedClaims,
    unverifiableClaims,
    validationStatus,
    issues,
    warnings,
    checkedClaimIds: claims.map((_, index) => `claim-${index + 1}`),
    validatedAt,
  };
}

export function createPendingApproval(runId: string, email: EmailDraft | null, validation: ValidationResult | null, now = new Date().toISOString()): ReviewApproval {
  return {
    approvalId: `${runId}-approval`,
    runId,
    approvalStatus: 'pending',
    reviewedEmail: email,
    validationStatus: validation?.validationStatus ?? null,
    updatedAt: now,
  };
}

export function editApprovalEmail(approval: ReviewApproval, email: EmailDraft, validation: ValidationResult, now = new Date().toISOString()): ReviewApproval {
  return {
    ...approval,
    approvalStatus: 'pending',
    reviewedEmail: email,
    validationStatus: validation.validationStatus,
    approvedAt: undefined,
    updatedAt: now,
  };
}

export function decideApproval(approval: ReviewApproval, decision: 'approved' | 'rejected', validation: ValidationResult | null, now = new Date().toISOString()): ReviewApproval {
  if (decision === 'approved') {
    const validated = validation?.isReviewReady && validation.validationStatus === 'supported';
    // A rejected draft must be edited or regenerated (which returns it to pending) before it can be approved.
    if (!validated || !approval.reviewedEmail || approval.approvalStatus === 'rejected') return approval;
  }
  return {
    ...approval,
    approvalStatus: decision,
    validationStatus: validation?.validationStatus ?? null,
    approvedAt: decision === 'approved' ? now : undefined,
    updatedAt: now,
  };
}

/** Re-checks stored approval state on load: an approval never outlives the validation it was based on. */
export function restoreApproval(approval: ReviewApproval, validation: ValidationResult | null, now = new Date().toISOString()): ReviewApproval {
  if (approval.approvalStatus !== 'approved' || validation?.isReviewReady) return approval;
  return {
    ...approval,
    approvalStatus: 'pending',
    validationStatus: validation?.validationStatus ?? null,
    approvedAt: undefined,
    updatedAt: now,
  };
}
