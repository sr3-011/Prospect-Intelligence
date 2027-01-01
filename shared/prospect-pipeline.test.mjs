import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decideApproval,
  editApprovalEmail,
  restoreApproval,
  generatePersonalizedEmail,
  scoreProspectSignals,
  validateEmailClaims,
  createPendingApproval,
} from './prospect-pipeline.ts';

const prospect = {
  prospectName: 'Maya Chen',
  jobDesignation: 'VP Operations',
  companyName: 'Contoso Cargo',
  companyWebsite: 'https://contoso.example',
  productOrService: 'Same-day delivery workflow automation',
  valueProposition: 'Automate same-day delivery operations coordination',
};

function signal(overrides = {}) {
  const evidence = [{
    findingId: 'finding-launch',
    sourceId: 'source-launch',
    sourceUrl: 'https://news.example/contoso-launch',
    title: 'Contoso Cargo launches a same-day delivery service',
    snippet: 'Contoso Cargo announced a same-day delivery service with automated operations coordination.',
    publishedAt: '2026-12-20T12:00:00.000Z',
    evidenceType: 'fact',
  }];
  return {
    signalId: 'signal-launch',
    signalType: 'product-launch',
    title: evidence[0].title,
    description: evidence[0].snippet,
    companyName: prospect.companyName,
    evidence,
    sourceId: evidence[0].sourceId,
    sourceUrl: evidence[0].sourceUrl,
    publishedAt: evidence[0].publishedAt,
    detectedAt: '2027-01-01T00:00:00.000Z',
    relevanceScore: 90,
    confidenceScore: 90,
    businessImpact: {
      statement: 'The launch may create new operating coordination requirements.',
      classification: 'inference',
      reasoning: 'Inferred from reported launch.',
      evidenceIds: ['finding-launch'],
    },
    recommendedOpportunity: {
      statement: 'A human could ask about coordinating same-day delivery operations.',
      classification: 'inference',
      reasoning: 'Suggested from the launch evidence.',
      evidenceIds: ['finding-launch'],
    },
    classificationReason: 'Explicit launch phrase in source headline.',
    isStale: false,
    ...overrides,
  };
}

function finding(overrides = {}) {
  return {
    findingId: 'finding-launch',
    sourceId: 'source-launch',
    title: 'Contoso Cargo launches a same-day delivery service',
    snippet: 'Contoso Cargo announced a same-day delivery service with automated operations coordination.',
    publishedAt: '2026-12-20T12:00:00.000Z',
    evidenceType: 'fact',
    isStale: false,
    relevance: 'high',
    ...overrides,
  };
}

const sources = [{
  sourceId: 'source-launch',
  url: 'https://news.example/contoso-launch',
  title: 'Contoso Cargo launches a same-day delivery service',
  sourceType: 'google-news-rss',
  publishedAt: '2026-12-20T12:00:00.000Z',
  retrievedAt: '2027-01-01T00:00:00.000Z',
  accessible: true,
  status: 'available',
}];

function makeDraft(body, base = {}) {
  const linkedSignal = signal();
  return {
    subject: 'A question about operations',
    opening: 'Hi Maya Chen,',
    observation: linkedSignal.title,
    valueProposition: prospect.valueProposition,
    callToAction: 'Would a short conversation be useful?',
    body,
    evidenceIds: ['finding-launch'],
    personalisationBasis: `Based on ${linkedSignal.title}`,
    usedSignalIds: [linkedSignal.signalId],
    evidenceReferences: linkedSignal.evidence,
    generationStatus: 'personalized',
    generationMode: 'deterministic-fallback',
    ...base,
  };
}

test('scores a high-fit signal with all four weighted dimensions', () => {
  const result = scoreProspectSignals(prospect, [signal()]);
  const score = result.scores[0];
  const expected = Math.round(
    score.componentScores.businessProblemAlignment * 0.35 +
    score.componentScores.productValuePropositionAlignment * 0.30 +
    score.componentScores.signalRelevance * 0.20 +
    score.componentScores.evidenceConfidence * 0.15,
  );
  assert.equal(result.status, 'scored');
  assert.equal(score.overallScore, expected);
  assert.ok(score.overallScore >= 70);
  assert.equal(score.fitStatus, 'high-fit');
  assert.equal(score.evidenceReferences[0].findingId, 'finding-launch');
});

test('produces medium-fit and low-fit outcomes without treating missing alignment as a match', () => {
  const mediumSignal = signal({
    relevanceScore: 65,
    confidenceScore: 60,
    title: 'Contoso Cargo announces a regional initiative',
    description: 'Contoso Cargo discusses operations.',
    evidence: [{ ...signal().evidence[0], title: 'Contoso Cargo announces a regional initiative', snippet: 'Contoso Cargo discusses operations.' }],
  });
  const unrelatedSignal = signal({
    relevanceScore: 10,
    confidenceScore: 10,
    title: 'Contoso Cargo announces an unrelated museum program',
    description: 'Contoso Cargo reports a museum activity.',
    evidence: [{ ...signal().evidence[0], title: 'Contoso Cargo announces an unrelated museum program', snippet: 'Contoso Cargo reports a museum activity.' }],
  });
  const medium = scoreProspectSignals(prospect, [mediumSignal]).scores[0];
  const low = scoreProspectSignals(prospect, [unrelatedSignal]).scores[0];
  assert.ok(medium.overallScore >= 45 && medium.overallScore < 70);
  assert.equal(medium.fitStatus, 'medium-fit');
  assert.ok(low.overallScore < 45);
  assert.equal(low.fitStatus, 'low-fit');
  assert.equal(low.componentScores.businessProblemAlignment, 0);
});

test('zero signals and invalid evidence return insufficient-evidence instead of a score', () => {
  assert.deepEqual(scoreProspectSignals(prospect, []), {
    status: 'insufficient-evidence',
    scores: [],
    message: 'No business signals were detected; prospect fit cannot be scored.',
  });
  const invalid = signal({ evidence: [{ ...signal().evidence[0], sourceUrl: 'javascript:alert(1)' }] });
  assert.equal(scoreProspectSignals(prospect, [invalid]).status, 'insufficient-evidence');
});

test('empty research returns no score and no personalized email', () => {
  const scoring = scoreProspectSignals(prospect, []);
  const generation = generatePersonalizedEmail(prospect, scoring, []);
  assert.equal(scoring.status, 'insufficient-evidence');
  assert.equal(generation.status, 'insufficient-evidence');
  assert.equal(generation.draft, undefined);
});

test('generates a concise deterministic draft linked to the strongest signal', () => {
  const signals = [signal()];
  const scoring = scoreProspectSignals(prospect, signals);
  const generation = generatePersonalizedEmail(prospect, scoring, signals);
  assert.equal(generation.status, 'generated');
  assert.ok(generation.draft);
  const words = generation.draft.body.trim().split(/\s+/).length;
  assert.ok(words >= 100 && words <= 150, `expected 100-150 words, got ${words}`);
  assert.equal(generation.draft.usedSignalIds[0], 'signal-launch');
  assert.equal(generation.draft.evidenceReferences[0].findingId, 'finding-launch');
  assert.equal(generation.draft.generationMode, 'deterministic-fallback');
});

test('fully supported company-specific factual claim can be reviewed', () => {
  const draft = makeDraft('Contoso Cargo launches a same-day delivery service.');
  const result = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  assert.equal(result.totalClaims, 1);
  assert.equal(result.supportedClaims, 1);
  assert.equal(result.validationStatus, 'supported');
  assert.equal(result.isReviewReady, true);
  assert.deepEqual(result.claims[0].supportingEvidenceIds, ['finding-launch']);
});

test('unsupported factual claim is surfaced and blocks review', () => {
  const draft = makeDraft('Operations expanded rapidly last quarter.');
  const result = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  assert.equal(result.unsupportedClaims, 1);
  assert.equal(result.validationStatus, 'unsupported');
  assert.equal(result.isReviewReady, false);
});

test('does not fully support a compound sentence with an added unsupported fact', () => {
  const draft = makeDraft('Contoso Cargo launches a same-day delivery service and increased revenue by 40%.');
  const result = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  assert.notEqual(result.validationStatus, 'supported');
  assert.equal(result.isReviewReady, false);
});

test('editing a reviewed email resets approval to pending and stores new validation', () => {
  const draft = makeDraft('Contoso Cargo launches a same-day delivery service.');
  const supported = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  const pending = createPendingApproval('run-1', draft, supported, '2027-01-01T00:00:00.000Z');
  const approved = decideApproval(pending, 'approved', supported, '2027-01-01T00:01:00.000Z');
  const edited = makeDraft('Contoso Cargo increased revenue by 40% this quarter.');
  const editedValidation = validateEmailClaims(edited, prospect, [finding()], sources, '2027-01-01T00:02:00.000Z');
  const afterEdit = editApprovalEmail(approved, edited, editedValidation, '2027-01-01T00:02:01.000Z');
  assert.equal(approved.approvalStatus, 'approved');
  assert.equal(afterEdit.approvalStatus, 'pending');
  assert.equal(afterEdit.approvedAt, undefined);
  assert.equal(afterEdit.validationStatus, 'unsupported');
});

test('rejection is recorded and approval is blocked for invalid claims', () => {
  const draft = makeDraft('Contoso Cargo launches a same-day delivery service.');
  const valid = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  const pending = createPendingApproval('run-2', draft, valid, '2027-01-01T00:00:00.000Z');
  assert.equal(decideApproval(pending, 'rejected', valid, '2027-01-01T00:01:00.000Z').approvalStatus, 'rejected');

  const invalidDraft = makeDraft('Contoso Cargo increased revenue by 40% this quarter.');
  const invalid = validateEmailClaims(invalidDraft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  assert.equal(decideApproval(pending, 'approved', invalid, '2027-01-01T00:01:00.000Z').approvalStatus, 'pending');
});

test('valid approval requires explicit decision and supported validation', () => {
  const draft = makeDraft('Contoso Cargo launches a same-day delivery service.');
  const validation = validateEmailClaims(draft, prospect, [finding()], sources, '2027-01-01T00:00:00.000Z');
  const pending = createPendingApproval('run-3', draft, validation, '2027-01-01T00:00:00.000Z');
  assert.equal(pending.approvalStatus, 'pending');
  const approved = decideApproval(pending, 'approved', validation, '2027-01-01T00:01:00.000Z');
  assert.equal(approved.approvalStatus, 'approved');
  assert.equal(approved.approvedAt, '2027-01-01T00:01:00.000Z');
});

const validatedAt = '2027-01-01T00:00:00.000Z';
const supportedLine = 'Contoso Cargo launches a same-day delivery service.';
const check = (body, base = {}, findings = [finding()]) =>
  validateEmailClaims(makeDraft(body, base), prospect, findings, sources, validatedAt, [signal()]);

test('generated email uses name, designation, company, signal and value proposition, and validates as supported', () => {
  const signals = [signal()];
  const { draft } = generatePersonalizedEmail(prospect, scoreProspectSignals(prospect, signals), signals);
  for (const expected of [prospect.prospectName, prospect.jobDesignation, prospect.companyName, prospect.valueProposition, signals[0].title]) {
    assert.ok(draft.body.includes(expected), `missing: ${expected}`);
  }
  assert.ok(draft.subject.includes(prospect.companyName));
  assert.ok(draft.body.includes(draft.callToAction));
  const validation = validateEmailClaims(draft, prospect, [finding()], sources, validatedAt, signals);
  assert.equal(validation.isReviewReady, true, JSON.stringify(validation.claims));
  assert.deepEqual(validation.claims.map((claim) => claim.status), ['supported']);
});

test('every signal type and awkward input still gives an approvable 100-150 word draft', () => {
  const types = ['market-expansion', 'hiring', 'leadership-change', 'product-launch', 'funding', 'partnership', 'operational-challenge', 'technology-adoption', 'acquisition', 'strategic-initiative'];
  const inputs = [
    prospect,
    { ...prospect, valueProposition: 'Save time' },
    { ...prospect, jobDesignation: 'Sr. Director', valueProposition: 'We automate delivery. We cut manual work by 30%! Teams move faster.' },
    { ...prospect, valueProposition: 'Automate delivery operations with fewer manual handoffs '.repeat(20) },
  ];
  for (const signalType of types) for (const input of inputs) {
    const signals = [signal({ signalType })];
    const { draft, message } = generatePersonalizedEmail(input, scoreProspectSignals(input, signals), signals);
    assert.ok(draft, `${signalType}: ${message}`);
    const words = draft.body.trim().split(/\s+/).length;
    assert.ok(words >= 100 && words <= 150, `${signalType}: ${words} words`);
    const validation = validateEmailClaims(draft, input, [finding()], sources, validatedAt, signals);
    assert.equal(validation.isReviewReady, true, `${signalType}: ${JSON.stringify(validation.claims)}`);
  }
});

test('invented numbers, hidden facts, changed roles and subject claims are unsupported', () => {
  const cases = [
    ['Contoso Cargo launches a same-day delivery service in 40 countries.'],
    [`${supportedLine} Contoso Cargo lost 40% of revenue and may hire.`],
    [`${supportedLine} Would you be open to a call since you lost customers?`],
    [`${supportedLine} I am writing to you as CEO at Contoso Cargo because I came across this public update:`],
    [`${supportedLine} Contoso Cargo does not launch a same-day delivery service.`],
    [supportedLine, { subject: 'Contoso Cargo revenue fell 40%' }],
    [supportedLine, { subject: 'Contoso Cargo: a question about the reported acquisition' }],
  ];
  for (const [body, base] of cases) {
    const result = check(body, base);
    assert.equal(result.validationStatus, 'unsupported', `${body} ${JSON.stringify(base)}`);
    assert.equal(result.isReviewReady, false);
  }
});

test('reworded tense is supported while overstated or reordered claims are only partial', () => {
  assert.equal(check('I saw that Contoso Cargo launched a same-day delivery service.').validationStatus, 'supported');
  const planned = finding({ title: 'Contoso Cargo plans to launch a same-day delivery service', snippet: '' });
  assert.equal(check('Contoso Cargo launched a same-day delivery service.', {}, [planned]).validationStatus, 'partially-supported');
  const deal = finding({ title: 'Contoso Cargo acquires RailCo', snippet: '' });
  assert.equal(check('RailCo acquired Contoso Cargo.', {}, [deal]).validationStatus, 'partially-supported');
});

test('all four claim statuses are reachable and sources are linked', () => {
  const unverifiable = check(`${supportedLine} We have saved clients millions.`);
  assert.equal(unverifiable.validationStatus, 'unverifiable');
  assert.deepEqual(unverifiable.claims[0].supportingSourceUrls, ['https://news.example/contoso-launch']);
  assert.equal(check(supportedLine, {}, []).validationStatus, 'unverifiable');
  assert.equal(check(supportedLine, {}, [finding({ evidenceType: 'inference' })]).validationStatus, 'unverifiable');
  assert.equal(check('Hi Maya,\n\nBest,').isReviewReady, false);
});

test('stale supporting research is flagged as a warning', () => {
  const result = check(supportedLine, {}, [finding({ isStale: true })]);
  assert.ok(result.issues.some((issue) => issue.code === 'stale_research' && issue.severity === 'warning'));
});

test('rejected drafts cannot be approved until edited, and stale stored approvals are reset', () => {
  const draft = makeDraft(supportedLine);
  const validation = check(supportedLine);
  const rejected = decideApproval(createPendingApproval('run-4', draft, validation), 'rejected', validation);
  assert.equal(decideApproval(rejected, 'approved', validation).approvalStatus, 'rejected');
  const reopened = editApprovalEmail(rejected, draft, validation);
  const approved = decideApproval(reopened, 'approved', validation);
  assert.equal(approved.approvalStatus, 'approved');
  assert.equal(restoreApproval(approved, validation).approvalStatus, 'approved');
  assert.equal(restoreApproval(approved, check('Contoso Cargo lost 40%.')).approvalStatus, 'pending');
});

test('scoring drops unusable evidence links and treats missing signal scores as zero', () => {
  const good = signal().evidence[0];
  const result = scoreProspectSignals(prospect, [signal({ relevanceScore: undefined, evidence: [{ ...good, sourceUrl: 'javascript:alert(1)' }, good] })]);
  assert.deepEqual(result.scores[0].evidenceReferences, [good]);
  assert.equal(result.scores[0].componentScores.signalRelevance, 0);
  assert.ok(Number.isInteger(result.scores[0].overallScore));
});

test('events credited to another company are not scored', () => {
  const classificationReason = 'Classified as funding because the explicit event phrase "raises ₹444 crore" and the company name occur in the same headline sentence.';
  const about = (title) => scoreProspectSignals(prospect, [signal({ title, description: '', classificationReason })]).status;
  assert.equal(about('Contoso Cargo shares fall 8% after RailCo raises ₹444 crore in funding'), 'insufficient-evidence');
  assert.equal(about('Contoso Cargo raises ₹444 crore in funding'), 'scored');
  assert.equal(about('Contoso Cargo, known as a regional carrier, raises ₹444 crore in funding'), 'scored');
});
