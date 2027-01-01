import type {
  BusinessSignal,
  InferredStatement,
  ResearchFinding,
  ResearchCollectionStatus,
  ResearchSource,
  SignalExtractionResult,
  SignalType,
} from './contracts';

export interface SignalExtractionInput {
  companyName: string;
  findings: ResearchFinding[];
  sources: ResearchSource[];
  detectedAt?: string;
  researchStatus?: ResearchCollectionStatus;
}

interface SignalRule {
  type: SignalType;
  eventPattern: RegExp;
  impact: string;
  opportunity: string;
}

const SIGNAL_RULES: SignalRule[] = [
  {
    type: 'acquisition',
    eventPattern: /\b(?:acquires?|acquired|acquisition of|merger with|merges with|to acquire)\b/gi,
    impact: 'The reported acquisition or merger may change the company\'s scale, operating model, or priorities.',
    opportunity: 'A human could ask whether the reported transaction creates new integration or operating needs.',
  },
  {
    type: 'funding',
    eventPattern: /\b(?:funding round|secures? funding|funding secured|raises?\s+(?:[$€£₹]|rs\.?\s*)?\d[\d,.]*(?:\s*(?:million|billion|mn|bn|crore|lakh))?|raised\s+(?:[$€£₹]|rs\.?\s*)?\d[\d,.]*(?:\s*(?:million|billion|mn|bn|crore|lakh))?|series\s+[a-f]\b|raised capital)\b/gi,
    impact: 'The reported funding may provide resources for growth or investment; the specific use of funds is not assumed.',
    opportunity: 'A human could ask whether the reported funding changes near-term investment priorities.',
  },
  {
    type: 'leadership-change',
    eventPattern: /\b(?:appoints?|appointed|names?\s+.{1,60}\s+as\s+(?:chief|ceo|cfo|cto|president|director)|steps down as|resigns as|joins as\s+(?:chief|ceo|cfo|cto|president|director))\b/gi,
    impact: 'A reported leadership change may affect decision-making or strategic priorities.',
    opportunity: 'A human could ask whether the leadership transition has changed the team\'s priorities.',
  },
  {
    type: 'product-launch',
    eventPattern: /\b(?:(?:launch(?:es|ed)?|unveils?|introduces?|rolls out)\b.{0,80}\b(?:product|service|platform|app|solution|offering|model|feature|product line)\b|launch of\b.{0,80}\b(?:product|service|platform|app|solution|offering|model|feature|product line)\b)/gi,
    impact: 'A reported launch may create new operational or go-to-market requirements.',
    opportunity: 'A human could ask what operational capabilities are needed to support the launch.',
  },
  {
    type: 'market-expansion',
    eventPattern: /\b(?:expands? into|expands? .{1,80}\b(?:market|region|facility|warehouse|gateway|hub|office|center)|expansion into|opens? (?:a )?(?:new )?(?:facility|warehouse|gateway|hub|office|center)|new (?:market|region|facility|warehouse|gateway|hub))\b/gi,
    impact: 'A reported expansion may increase geographic or operational complexity.',
    opportunity: 'A human could ask how the company plans to support operations in the reported new market or location.',
  },
  {
    type: 'hiring',
    eventPattern: /\b(?:hiring|recruits?|recruiting|recruitment|plans to hire|adds? \d[\d,]* jobs|creates? \d[\d,]* jobs)\b/gi,
    impact: 'The reported hiring activity may indicate workforce growth or changing capacity requirements.',
    opportunity: 'A human could ask whether workforce growth is changing onboarding or operational coordination needs.',
  },
  {
    type: 'partnership',
    eventPattern: /\b(?:partners? with|partnership with|strategic alliance with|collaborates? with)\b/gi,
    impact: 'The reported partnership may introduce new coordination or integration requirements.',
    opportunity: 'A human could ask how the organizations will coordinate the reported partnership.',
  },
  {
    type: 'operational-challenge',
    eventPattern: /\b(?:disruptions?|delays?|shortages?|shutdowns?|service outage|operational challenge|supply chain disruption)\b/gi,
    impact: 'The report describes an operational challenge that may affect service delivery or execution.',
    opportunity: 'A human could ask whether the reported challenge is ongoing and what operational support is useful.',
  },
  {
    type: 'technology-adoption',
    eventPattern: /\b(?:(?:adopts?|deploys?|implements?|rolls out|migrates? to)\s+(?:a\s+|an\s+|new\s+)?(?:AI|artificial intelligence|automation|cloud|technology|platform|software|system)|AI implementation)\b/gi,
    impact: 'The report indicates technology adoption that may change workflows or systems.',
    opportunity: 'A human could ask how the reported technology change affects existing workflows.',
  },
  {
    type: 'strategic-initiative',
    eventPattern: /\b(?:announces? (?:a )?strategic initiative|launches? (?:a )?strategic plan|strategic initiative to|enters? (?:a )?new business segment)\b/gi,
    impact: 'The stated initiative may change business priorities; its results are not assumed.',
    opportunity: 'A human could ask which operational priorities support the announced initiative.',
  },
];

const normaliseText = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function canonicalUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.toString().replace(/\/$/, '').toLowerCase();
  } catch {
    return null;
  }
}

function containsCompany(text: string, companyName: string): boolean {
  const normalText = ` ${normaliseText(text)} `;
  const normalCompany = normaliseText(companyName);
  if (!normalCompany) return false;
  return normalText.includes(` ${normalCompany} `);
}

function makeInference(statement: string, reasoning: string, findingId: string): InferredStatement {
  return {
    statement,
    classification: 'inference',
    reasoning,
    evidenceIds: [findingId],
  };
}

/** Deterministic heuristic score (0-92), not a probability or calibrated confidence estimate. */
function calculateConfidence(input: {
  titleHasEvent: boolean;
  descriptionHasEvent: boolean;
  companyInTitle: boolean;
  companyInDescription: boolean;
  freshness: 'fresh' | 'stale' | 'unknown';
}): number {
  let score = input.titleHasEvent ? 58 : input.descriptionHasEvent ? 38 : 0;
  score += input.companyInTitle ? 20 : input.companyInDescription ? 12 : 0;
  score += input.freshness === 'fresh' ? 8 : input.freshness === 'stale' ? -25 : 0;
  return Math.max(0, Math.min(92, score));
}

/** Deterministic evidence-fit heuristic (0-100); not prospect/product fit. */
function calculateEvidenceRelevance(input: {
  titleHasEvent: boolean;
  descriptionHasEvent: boolean;
  companyInTitle: boolean;
  companyInDescription: boolean;
  freshness: 'fresh' | 'stale' | 'unknown';
}): number {
  let score = input.titleHasEvent ? 55 : input.descriptionHasEvent ? 35 : 0;
  score += input.companyInTitle ? 20 : input.companyInDescription ? 12 : 0;
  score += input.descriptionHasEvent ? 15 : 0;
  score += input.freshness === 'fresh' ? 10 : input.freshness === 'stale' ? -30 : 0;
  return Math.max(0, Math.min(100, score));
}

function getFreshness(finding: ResearchFinding, detectedAt: string): 'fresh' | 'stale' | 'unknown' {
  if (finding.isStale) return 'stale';
  if (!finding.publishedAt) return 'unknown';
  const publishedTime = Date.parse(finding.publishedAt);
  const detectedTime = Date.parse(detectedAt);
  if (!Number.isFinite(publishedTime) || !Number.isFinite(detectedTime)) return 'unknown';
  return detectedTime - publishedTime > 180 * 24 * 60 * 60 * 1000 ? 'stale' : 'fresh';
}

export function extractBusinessSignals(input: SignalExtractionInput): SignalExtractionResult {
  const extractedAt = input.detectedAt ?? new Date().toISOString();
  const companyName = input.companyName.trim();
  const sourcesById = new Map(input.sources.map((source) => [source.sourceId, source]));
  const seenFindingTitles = new Set<string>();
  const seenEvents = new Set<string>();
  const signals: BusinessSignal[] = [];

  if (input.researchStatus === 'failed') {
    return {
      status: 'failed',
      signals,
      extractedAt,
      message: 'Research collection failed; no findings were classified.',
    };
  }

  if (!companyName || input.findings.length === 0) {
    return {
      status: 'empty',
      signals,
      extractedAt,
      message: companyName ? 'Research has no findings to classify.' : 'Company name is required for signal extraction.',
    };
  }

  for (const finding of input.findings) {
    if (finding.evidenceType !== 'fact') continue;

    const source = sourcesById.get(finding.sourceId);
    const sourceUrl = source ? canonicalUrl(source.url) : null;
    if (!source || !sourceUrl || !source.accessible || source.status !== 'available') continue;

    const title = finding.title.trim();
    const snippet = finding.snippet.trim();
    if (!title && !snippet) continue;

    const titleKey = normaliseText(title);
    if (titleKey && seenFindingTitles.has(titleKey)) continue;

    const matches = removeOverlappingMatches([
      ...findEventMatches(title, companyName, 'title'),
      ...findEventMatches(snippet, companyName, 'description'),
    ]);
    const emittedForFinding = new Set<string>();
    const freshness = getFreshness(finding, extractedAt);

    for (const match of matches) {
      const eventSentenceKey = normaliseText(match.sentence);
      const eventInFindingKey = `${match.rule.type}|${eventSentenceKey}`;
      if (emittedForFinding.has(eventInFindingKey)) continue;

      const eventKey = `${sourceUrl}|${eventInFindingKey}`;
      if (seenEvents.has(eventKey)) continue;

      const titleHasEvent = match.titleHasEvent;
      const descriptionHasEvent = match.descriptionHasEvent;
      const companyInTitle = titleHasEvent;
      const companyInDescription = descriptionHasEvent;
      const reason = `Classified as ${match.rule.type} because the explicit event phrase "${match.phrase}" and the company name occur in the same ${match.field === 'title' ? 'headline' : 'description'} sentence.`;
      const evidence: BusinessSignal['evidence'] = [{
        findingId: finding.findingId,
        sourceId: finding.sourceId,
        sourceUrl: source.url,
        title: finding.title,
        snippet: finding.snippet,
        publishedAt: finding.publishedAt,
        evidenceType: 'fact',
      }];

      signals.push({
        signalId: `signal_${finding.findingId}_${match.rule.type}_${signals.length + 1}`.replace(/[^a-z0-9_-]/gi, '_'),
        signalType: match.rule.type,
        title: finding.title,
        description: finding.snippet,
        companyName,
        evidence,
        sourceId: finding.sourceId,
        sourceUrl: source.url,
        publishedAt: finding.publishedAt,
        detectedAt: extractedAt,
        // This deterministic heuristic measures event/evidence fit, not prospect/product fit or probability.
        relevanceScore: calculateEvidenceRelevance({ titleHasEvent, descriptionHasEvent, companyInTitle, companyInDescription, freshness }),
        confidenceScore: calculateConfidence({ titleHasEvent, descriptionHasEvent, companyInTitle, companyInDescription, freshness }),
        businessImpact: makeInference(match.rule.impact, `This is a possible implication of the reported ${match.rule.type} event; it is not stated as a verified company fact.`, finding.findingId),
        recommendedOpportunity: makeInference(match.rule.opportunity, `This is a suggested human-review question derived from the event category, not a claim about a confirmed company need.`, finding.findingId),
        classificationReason: reason,
        isStale: freshness === 'stale',
      });

      emittedForFinding.add(eventInFindingKey);
      seenEvents.add(eventKey);
    }

    if (matches.length && titleKey) seenFindingTitles.add(titleKey);
  }

  return {
    status: signals.length
      ? input.researchStatus === 'partial' ? 'partial' : 'completed'
      : 'empty',
    signals,
    extractedAt,
    message: signals.length
      ? `Extracted ${signals.length} evidence-backed business signal${signals.length === 1 ? '' : 's'}.`
      : 'No findings met the company-association and concrete-event evidence requirements.',
  };
}

interface EventMatch {
  rule: SignalRule;
  phrase: string;
  sentence: string;
  field: 'title' | 'description';
  start: number;
  end: number;
  titleHasEvent: boolean;
  descriptionHasEvent: boolean;
}

function companySubjectPattern(companyName: string): RegExp | null {
  const words = normaliseText(companyName).split(' ').filter(Boolean);
  if (!words.length) return null;
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(^|[^a-z0-9])(${escaped.join('[^a-z0-9]+')})(?=$|[^a-z0-9])`, 'gi');
}

function sentenceSegments(value: string): string[] {
  return value.split(/(?<=[.!?;])\s+|[\r\n]+/).map((part) => part.trim()).filter(Boolean);
}

function companyPrecedesEvent(sentence: string, companyName: string, eventIndex: number): boolean {
  const pattern = companySubjectPattern(companyName);
  if (!pattern) return false;

  const matches = [...sentence.matchAll(pattern)];
  const preceding = matches.filter((match) => (match.index ?? Number.POSITIVE_INFINITY) < eventIndex);
  const companyMatch = preceding.at(-1);
  if (!companyMatch || companyMatch.index === undefined) return false;

  const companyEnd = companyMatch.index + companyMatch[0].length;
  const gap = sentence.slice(companyEnd, eventIndex);
  if (gap.length > 110) return false;
  if (/\b(?:while|whereas|but|however|although|rival|competitor|subsidiary|affiliate|partner|customer|supplier|another|other)\b/i.test(gap)) return false;
  return true;
}

function findEventMatches(text: string, companyName: string, field: 'title' | 'description'): EventMatch[] {
  const matches: EventMatch[] = [];

  for (const sentence of sentenceSegments(text)) {
    for (const rule of SIGNAL_RULES) {
      for (const match of sentence.matchAll(rule.eventPattern)) {
        const index = match.index ?? -1;
        if (index < 0 || !companyPrecedesEvent(sentence, companyName, index)) continue;
        const candidate: EventMatch = {
          rule,
          phrase: match[0],
          sentence,
          field,
          start: index,
          end: index + match[0].length,
          titleHasEvent: field === 'title',
          descriptionHasEvent: field === 'description',
        };
        const overlapsHigherPriority = matches.some((existing) =>
          existing.field === candidate.field &&
          existing.sentence === candidate.sentence &&
          candidate.start < existing.end && candidate.end > existing.start,
        );
        if (!overlapsHigherPriority) matches.push(candidate);
      }
    }
  }

  return matches;
}

function removeOverlappingMatches(matches: EventMatch[]): EventMatch[] {
  const selected: EventMatch[] = [];

  for (const candidate of matches) {
    const overlaps = selected.some((existing) =>
      existing.field === candidate.field &&
      existing.sentence === candidate.sentence &&
      candidate.start < existing.end && candidate.end > existing.start,
    );
    if (overlaps) continue;
    selected.push(candidate);
  }

  return selected;
}