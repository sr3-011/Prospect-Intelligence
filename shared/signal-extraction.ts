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

const AMOUNT = String.raw`(?:(?:[$€£₹]|rs\.?|inr|usd)\s*)?\d[\d,.]*[\s-]*(?:million|billion|mn|bn|crores?|cr|lakhs?|m|b)\b`;
const ROUND = String.raw`(?:funding|investment(?!\s+(?:targets?|plans?|limits?|outlook|guidance|fees?))|capital(?!\s+expenditure)|pre-ipo\s+(?:placement|round)|series\s+[a-f]\b)`;
// Amounts need a scale unit, so "raises growth concerns" and "raises Rs 10 handling fee" are not funding.
const FUNDING_PATTERN = new RegExp([
  String.raw`\brais(?:es|ed)\s+(?:(?:over|about|around|nearly|almost|up to|more than|another|an additional|a fresh|fresh)\s+)?${AMOUNT}`,
  String.raw`\b(?:rais(?:es|ed)|secur(?:es|ed)|bags|bagged|clos(?:es|ed)|receiv(?:es|ed)|complet(?:es|ed))\s+(?:(?!(?:orders?|contracts?|deals?|concerns?|questions?|fears?|doubts?|stake)\b)\S+\s+){0,7}?${ROUND}`,
  String.raw`${AMOUNT}[\s-]*(?:fundraise|fundraising)\b`,
  String.raw`\b(?:funding round|funding secured|pre-ipo (?:placement|round)|series\s+[a-f])\b`,
].join('|'), 'gi');
/** The company is an investor, a bystander or only planning to raise; or a person or investor is the one raising. */
const NOT_FUNDED = /\b(?:leads?|led|invests?|invested|joins?|joined|participates?|participated|backs|investors?|backers?|founders?|co-founders?|plans?|planning|eyes|seeks?|considers?|mulls|talks|may|could|not|denies|fails?|cancels?|cancelled|postpones?|postponed|defers?|scraps?|shelves|before|ahead of)\b/i;

const SIGNAL_RULES: SignalRule[] = [
  {
    type: 'acquisition',
    eventPattern: /\b(?:acquires?|acquired|acquisition of|merger with|merges with|to acquire)\b/gi,
    impact: 'The reported acquisition or merger may change the company\'s scale, operating model, or priorities.',
    opportunity: 'A human could ask whether the reported transaction creates new integration or operating needs.',
  },
  {
    type: 'funding',
    eventPattern: FUNDING_PATTERN,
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

/** Parsed without the URL global: n8n's Code node sandbox does not provide it, so every source looked invalid. */
function canonicalUrl(value: string): string | null {
  const match = value.trim().match(/^(https?):\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?)(\/[^\s?#]*)?(?:\?([^\s#]*))?(?:#\S*)?$/i);
  if (!match) return null;
  const [, protocol, host, path = '', query = ''] = match;
  const kept = query.split('&').filter((part) => part && !/^(?:utm_[^=]+|gclid|fbclid)(?:=|$)/i.test(part));
  return `${protocol}://${host}${path.replace(/\/+$/, '')}${kept.length ? `?${kept.join('&')}` : ''}`.toLowerCase();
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
  }

  const events = mergeRepeatedEvents(signals);
  return {
    status: events.length
      ? input.researchStatus === 'partial' ? 'partial' : 'completed'
      : 'empty',
    signals: events,
    extractedAt,
    message: events.length
      ? `Extracted ${events.length} evidence-backed business signal${events.length === 1 ? '' : 's'}.`
      : 'No findings met the company-association and concrete-event evidence requirements.',
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const UNIT_VALUE: Record<string, number> = { lakh: 1e5, million: 1e6, mn: 1e6, m: 1e6, crore: 1e7, cr: 1e7, billion: 1e9, bn: 1e9, b: 1e9 };
/** Words that describe the kind of event rather than identify which one it is. */
const GENERIC_EVENT_WORDS = new Set(`a an and the of in into on at by for from to with its it is has have as new more over
  firm company startup business ltd limited pvt private inc technologies report reported say said announce announced
  acquire acquired acquisition merger merge launch launched unveil unveiled introduce introduced roll rolled out product service platform app solution offering model feature line
  appoint appointed name named step down resign join expand expansion open opened facility warehouse gateway hub office center market region
  hire hiring recruit recruiting recruitment plan add create job employee people worker staff partner partnership strategic alliance collaborate initiative enter segment
  adopt deploy implement implementation migrate technology system`.split(/\s+/));

interface EventIdentity {
  amount?: { value: number; currency: string };
  /** Funding stage, e.g. "series b" or "pre-ipo". */
  stage?: string;
  /** Identifying words of the event subject: the acquired company, appointee, place, product or headcount. */
  subject: Set<string>;
  wording: string;
  publishedTime: number;
}

function parseAmount(text: string): EventIdentity['amount'] {
  const match = text.match(/([$€£₹]|\b(?:rs\.?|inr|usd)(?=\s*\d))?\s*(\d[\d,]*(?:\.\d+)?)[\s-]*(million|billion|mn|bn|crore|cr|lakh|m|b)s?\b/i);
  if (!match) return undefined;
  const symbol = (match[1] ?? '').toLowerCase().replace('.', '');
  const currency = ['₹', 'rs', 'inr'].includes(symbol) ? 'INR' : ['$', 'usd'].includes(symbol) ? 'USD' : symbol;
  return { value: Number(match[2].replace(/,/g, '')) * UNIT_VALUE[match[3].toLowerCase()], currency };
}

function identifyingWords(text: string, companyName: string): Set<string> {
  const company = new Set(normaliseText(companyName).split(' '));
  const words = text.toLowerCase().match(/\d[\d,.]*\d|[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words
    .filter((word) => !company.has(word))
    .map((word) => (/^\d/.test(word) ? word.replace(/,/g, '') : word.length > 3 ? word.replace(/(?<!s)s$/, '') : word))
    .filter((word) => word.length > 1 && !GENERIC_EVENT_WORDS.has(word)));
}

function identifyEvent(signal: BusinessSignal): EventIdentity {
  const phrase = signal.classificationReason.match(/event phrase "([\s\S]+?)" and the company/)?.[1] ?? '';
  const inHeadline = signal.classificationReason.includes('headline sentence');
  // Google News titles end in " - Publisher", which is not part of the event.
  const text = inHeadline ? signal.title.replace(/\s+-\s+[^-]{1,60}$/, '') : signal.description;
  const sentence = sentenceSegments(text).find((part) => part.includes(phrase)) ?? phrase;
  const start = sentence.indexOf(phrase);
  const type = signal.signalType;

  // The subject normally follows the event verb; people and problems may also come before it.
  const before = type === 'leadership-change' || type === 'operational-challenge' ? sentence.slice(0, start) : '';
  const asideStarts = ['acquisition', 'partnership', 'leadership-change', 'hiring'].includes(type)
    ? /[,:]|\s(?:as|to|amid|after|following|while|ahead of)\s|\sfor\s(?=[$€£₹]|rs)/i
    : /[,:]|\s(?:amid|after|following|while|ahead of)\s/i;
  const subject = identifyingWords(`${before} ${phrase}`, signal.companyName);
  for (const clause of sentence.slice(start + phrase.length).split(asideStarts)) {
    const words = identifyingWords(clause, signal.companyName);
    words.forEach((word) => subject.add(word));
    // Keep only the clause naming the subject; later ones are commentary that varies by publisher.
    if (subject.size) break;
  }

  return {
    amount: type === 'funding' ? parseAmount(phrase) : undefined,
    stage: type === 'funding' ? sentence.match(/\b(?:series\s+[a-f]\b|pre-ipo)/i)?.[0].toLowerCase().replace(/\s+/g, ' ') : undefined,
    subject,
    wording: sentence.toLowerCase().replace(/\s+/g, ' ').trim(),
    publishedTime: Date.parse(signal.publishedAt ?? ''),
  };
}

/** True only when there is positive evidence that two reports describe the same event. */
function isSameEvent(left: { signal: BusinessSignal; event: EventIdentity }, right: { signal: BusinessSignal; event: EventIdentity }): boolean {
  if (left.signal.signalType !== right.signal.signalType) return false;
  if (normaliseText(left.signal.companyName) !== normaliseText(right.signal.companyName)) return false;
  const sameFinding = left.signal.evidence[0].findingId === right.signal.evidence[0].findingId;
  const daysApart = Math.abs(left.event.publishedTime - right.event.publishedTime) / DAY_MS;
  if (daysApart > 14) return false;
  if (left.event.wording === right.event.wording) return true;

  if (left.signal.signalType === 'funding') {
    const [a, b] = [left.event, right.event];
    if (a.stage && b.stage && a.stage !== b.stage) return false;
    if (a.amount && b.amount) {
      // 2% covers rounding such as "Rs 444 crore" and "Rs 444.36 Cr". Currencies are never converted.
      const sameCurrency = !a.amount.currency || !b.amount.currency || a.amount.currency === b.amount.currency;
      return sameCurrency && Math.abs(a.amount.value - b.amount.value) <= 0.02 * Math.max(a.amount.value, b.amount.value);
    }
    return sameFinding || daysApart <= 3;
  }

  // One report may give less detail, but each naming something the other does not means different events.
  const [small, large] = [left.event.subject, right.event.subject].sort((a, b) => a.size - b.size);
  return small.size > 0 && [...small].every((word) => large.has(word));
}

/** Keeps one canonical signal per event, with every distinct supporting article as evidence. */
export function mergeRepeatedEvents(signals: BusinessSignal[]): BusinessSignal[] {
  const reports = signals.map((signal, index) => ({ signal, index, event: identifyEvent(signal) }));
  const detail = ({ event }: (typeof reports)[number]) => (event.amount ? 2 : 0) + (event.stage ? 1 : 0) + event.subject.size;
  const groups: Array<typeof reports> = [];

  // The most detailed reports form groups first. A vague one that fits several events stays separate.
  for (const report of [...reports].sort((a, b) =>
    Number(Boolean(b.event.amount)) - Number(Boolean(a.event.amount)) || detail(b) - detail(a) || a.index - b.index)) {
    const matching = groups.filter((group) => group.every((member) => isSameEvent(member, report)));
    if (matching.length === 1) matching[0].push(report);
    else groups.push([report]);
  }

  const strength = ({ signal }: (typeof reports)[number]) => signal.confidenceScore + signal.relevanceScore;
  const companyLeads = ({ signal }: (typeof reports)[number]) => Number(normaliseText(signal.title).startsWith(normaliseText(signal.companyName)));
  return groups
    .map((group) => [...group].sort((a, b) => a.index - b.index))
    .sort((a, b) => a[0].index - b[0].index)
    .map((group) => {
      const canonical = [...group].sort((a, b) => strength(b) - strength(a) || companyLeads(b) - companyLeads(a) || a.index - b.index)[0].signal;
      const seen = new Set<string>();
      const evidence = [canonical, ...group.map(({ signal }) => signal)].flatMap((signal) => signal.evidence).filter((item) => {
        const url = canonicalUrl(item.sourceUrl) ?? item.sourceUrl;
        if (seen.has(item.findingId) || seen.has(url)) return false;
        seen.add(item.findingId).add(url);
        return true;
      });
      const evidenceIds = evidence.map((item) => item.findingId);
      return {
        ...canonical,
        evidence,
        businessImpact: { ...canonical.businessImpact, evidenceIds },
        recommendedOpportunity: { ...canonical.recommendedOpportunity, evidenceIds },
      };
    });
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
  // Google News joins several headlines with non-breaking spaces; "Rs. 444" and "Pvt. Ltd." are not sentence ends.
  return value.split(/(?<=[.!?;])(?<!\b(?:rs|pvt|ltd|inc|co)\.)\s+|[\r\n]+|(?:&nbsp;|\u00a0)+|\s+\|\s+/i).map((part) => part.trim()).filter(Boolean);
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

/** Rejects funding whose nearest grammatical subject is another organisation or person. */
function fundingBelongsToCompany(sentence: string, companyName: string, eventIndex: number): boolean {
  const pattern = companySubjectPattern(companyName);
  const company = pattern ? [...sentence.slice(0, eventIndex).matchAll(pattern)].at(-1) : undefined;
  if (!company || company.index === undefined) return false;
  const gap = sentence.slice(company.index + company[0].length, eventIndex);
  if (NOT_FUNDED.test(gap)) return false;
  // "Swiggy falls as Zepto raises ..."
  if (/\b(?:[Aa]fter|[Aa]mid|[Aa]s|[Ff]ollowing|[Ww]hen|[Ss]ince|[Bb]ecause)\s+\p{Lu}/u.test(gap)) return false;
  // "Swiggy Shares Fall, Zepto Raises ..."
  if (/[,:–—]\s*\p{Lu}[\p{L}\d]*(?:\s+\p{Lu}[\p{L}\d]*)?\s+$/u.test(gap)) return false;
  // "Swiggy slips and Zepto raises ..." (but "Shadowfax Technologies raises ..." is the company itself)
  return !(/(?:^|\s)\p{Ll}/u.test(gap) && /\s\p{Lu}[\p{L}\d]*\s+$/u.test(gap));
}

function findEventMatches(text: string, companyName: string, field: 'title' | 'description'): EventMatch[] {
  const matches: EventMatch[] = [];

  for (const sentence of sentenceSegments(text)) {
    for (const rule of SIGNAL_RULES) {
      for (const match of sentence.matchAll(rule.eventPattern)) {
        const index = match.index ?? -1;
        if (index < 0 || !companyPrecedesEvent(sentence, companyName, index)) continue;
        if (rule.type === 'funding' && !fundingBelongsToCompany(sentence, companyName, index)) continue;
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