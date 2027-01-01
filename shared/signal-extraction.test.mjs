import assert from 'node:assert/strict';
import test from 'node:test';
import { extractBusinessSignals } from './signal-extraction.ts';

const detectedAt = '2027-01-01T00:00:00.000Z';
const companyName = 'Acme Logistics';

function makeInput({ title, snippet = '', url = 'https://news.example/story/1', publishedAt = '2026-12-20T12:00:00.000Z', isStale = false, accessible = true, status = 'available', evidenceType = 'fact', company = companyName }) {
  return {
    companyName: company,
    detectedAt,
    findings: [{
      findingId: 'finding-1',
      sourceId: 'source-1',
      title,
      snippet,
      publishedAt,
      evidenceType,
      isStale,
      relevance: 'high',
    }],
    sources: [{
      sourceId: 'source-1',
      url,
      title: 'Source title',
      sourceType: 'google-news-rss',
      retrievedAt: detectedAt,
      accessible,
      status,
    }],
  };
}

const categoryCases = [
  ['acquisition', 'Acme Logistics acquires North Parcel'],
  ['funding', 'Acme Logistics raises $20 million in Series B funding'],
  ['leadership-change', 'Acme Logistics appoints Jordan Lee as Chief Technology Officer'],
  ['product-launch', 'Acme Logistics launches a same-day delivery service'],
  ['market-expansion', 'Acme Logistics expands into western India'],
  ['hiring', 'Acme Logistics plans to hire 500 new employees'],
  ['partnership', 'Acme Logistics partners with RailCo'],
  ['operational-challenge', 'Acme Logistics reports a supply chain disruption'],
  ['technology-adoption', 'Acme Logistics adopts a cloud platform'],
  ['strategic-initiative', 'Acme Logistics announces a strategic initiative to optimize routes'],
];

for (const [expectedType, title] of categoryCases) {
  test(`classifies ${expectedType} from a concrete headline`, () => {
    const result = extractBusinessSignals(makeInput({ title }));
    assert.equal(result.status, 'completed');
    assert.equal(result.signals.length, 1);
    assert.equal(result.signals[0].signalType, expectedType);
  });
}

test('requires company association and a concrete event phrase', () => {
  const noCompany = extractBusinessSignals(makeInput({
    title: 'Regional delivery network expands into western India',
    snippet: 'A new network is planned.',
  }));
  const scatteredCompanyWords = extractBusinessSignals(makeInput({
    title: 'Acme acquires a regional carrier; logistics operations continue',
    snippet: 'Acme made the announcement.',
  }));
  const genericCopy = extractBusinessSignals(makeInput({
    title: 'Acme Logistics provides integrated logistics services',
    snippet: 'The company offers parcel and freight solutions.',
  }));
  const genericInvestment = extractBusinessSignals(makeInput({
    title: 'Acme Logistics discusses investment in new technology',
  }));
  const vagueLaunch = extractBusinessSignals(makeInput({
    title: 'Acme Logistics launches a strategic initiative to optimize routes',
  }));
  const crossFieldMatch = extractBusinessSignals(makeInput({
    title: 'Acme Logistics quarterly update',
    snippet: 'North Parcel acquires a regional carrier.',
  }));
  const companyAsAcquisitionTarget = extractBusinessSignals(makeInput({
    title: 'North Parcel acquires Acme Logistics',
    snippet: 'Acme Logistics published its quarterly update.',
  }));
  const rivalIsEventSubject = extractBusinessSignals(makeInput({
    title: 'Acme Logistics reports that rival North Parcel acquired a carrier',
  }));

  assert.equal(noCompany.signals.length, 0);
  assert.equal(scatteredCompanyWords.signals.length, 0);
  assert.equal(genericCopy.signals.length, 0);
  assert.equal(genericInvestment.signals.length, 0);
  assert.equal(vagueLaunch.signals[0].signalType, 'strategic-initiative');
  assert.equal(crossFieldMatch.signals.length, 0);
  assert.equal(companyAsAcquisitionTarget.signals.length, 0);
  assert.equal(rivalIsEventSubject.signals.length, 0);
});

test('preserves distinct acquisition and funding events from one finding and URL', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics acquires North Parcel',
    snippet: 'Acme Logistics also raises $20 million in a Series B funding round.',
  }));

  assert.deepEqual(result.signals.map((signal) => signal.signalType), ['acquisition', 'funding']);
  assert.equal(new Set(result.signals.map((signal) => signal.sourceUrl)).size, 1);
});

test('preserves separate same-category events from different sentences in one article', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics expands into western India',
    snippet: 'Acme Logistics also opens a new warehouse in Jaipur.',
  }));

  assert.deepEqual(result.signals.map((signal) => signal.signalType), ['market-expansion', 'market-expansion']);
});

test('uses category precedence only for overlapping phrases that describe one event', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics launches a strategic plan for its new product platform',
  }));

  assert.equal(result.signals.length, 1);
  assert.equal(result.signals[0].signalType, 'product-launch');
});

test('requires event evidence in title or description and keeps confidence bounded', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics quarterly update',
    snippet: 'Acme Logistics announces a strategic initiative to open a new business segment.',
  }));

  assert.equal(result.signals.length, 1);
  assert.equal(result.signals[0].signalType, 'strategic-initiative');
  assert.ok(result.signals[0].confidenceScore < 80);
});

test('keeps facts traceable and marks business implications as inferences', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics expands into western India',
  }));
  const signal = result.signals[0];

  assert.equal(signal.evidence[0].evidenceType, 'fact');
  assert.equal(signal.evidence[0].findingId, 'finding-1');
  assert.equal(signal.evidence[0].sourceUrl, 'https://news.example/story/1');
  assert.equal(signal.businessImpact.classification, 'inference');
  assert.equal(signal.recommendedOpportunity.classification, 'inference');
  assert.match(signal.businessImpact.reasoning, /not stated as a verified company fact/);
});

test('deduplicates equivalent URLs and normalized titles', () => {
  const input = makeInput({ title: 'Acme Logistics expands into western India' });
  input.findings.push(
    { ...input.findings[0], findingId: 'finding-duplicate-url' },
    { ...input.findings[0], findingId: 'finding-duplicate-title', sourceId: 'source-2' },
  );
  input.sources.push({
    ...input.sources[0],
    sourceId: 'source-2',
    url: 'https://news.example/another-story?utm_source=feed',
  });
  input.sources[0].url = 'https://news.example/another-story#top';

  const result = extractBusinessSignals(input);
  assert.equal(result.signals.length, 1);
});

test('deduplicates identical normalized titles even when URLs differ', () => {
  const input = makeInput({ title: 'Acme Logistics expands into western India' });
  input.findings.push({
    ...input.findings[0],
    findingId: 'finding-syndicated-copy',
    sourceId: 'source-2',
  });
  input.sources.push({
    ...input.sources[0],
    sourceId: 'source-2',
    url: 'https://another-news.example/reprint',
  });

  const result = extractBusinessSignals(input);
  assert.equal(result.signals.length, 1);
  assert.equal(result.signals[0].evidence[0].findingId, 'finding-1');
});

test('marks stale evidence and lowers its evidence relevance and confidence', () => {
  const fresh = extractBusinessSignals(makeInput({ title: 'Acme Logistics expands into western India' })).signals[0];
  const stale = extractBusinessSignals(makeInput({
    title: 'Acme Logistics expands into western India',
    publishedAt: '2025-01-01T00:00:00.000Z',
  })).signals[0];

  assert.equal(stale.isStale, true);
  assert.ok(stale.confidenceScore < fresh.confidenceScore);
  assert.ok(stale.relevanceScore < fresh.relevanceScore);
});

test('treats a missing publication date as unknown and awards no freshness bonus', () => {
  const dated = extractBusinessSignals(makeInput({
    title: 'Acme Logistics expands into western India',
  })).signals[0];
  const undatedInput = makeInput({ title: 'Acme Logistics expands into western India' });
  undatedInput.findings[0].publishedAt = undefined;
  const undated = extractBusinessSignals(undatedInput).signals[0];

  assert.equal(undated.publishedAt, undefined);
  assert.equal(undated.isStale, false);
  assert.equal(undated.confidenceScore, dated.confidenceScore - 8);
  assert.equal(undated.relevanceScore, dated.relevanceScore - 10);
});

test('skips findings with missing or invalid source URLs', () => {
  const missing = makeInput({ title: 'Acme Logistics expands into western India', url: '' });
  const invalid = makeInput({ title: 'Acme Logistics expands into western India', url: 'javascript:alert(1)' });

  assert.equal(extractBusinessSignals(missing).signals.length, 0);
  assert.equal(extractBusinessSignals(invalid).signals.length, 0);
});

test('skips inaccessible sources and non-factual findings', () => {
  const inaccessible = makeInput({ title: 'Acme Logistics expands into western India', accessible: false, status: 'unavailable' });
  const inferred = makeInput({ title: 'Acme Logistics expands into western India', evidenceType: 'inference' });

  assert.equal(extractBusinessSignals(inaccessible).signals.length, 0);
  assert.equal(extractBusinessSignals(inferred).signals.length, 0);
});

test('returns an empty result for empty research or no qualifying signals', () => {
  const emptyResearch = extractBusinessSignals({ companyName, findings: [], sources: [], detectedAt });
  const noSignal = extractBusinessSignals(makeInput({ title: 'Acme Logistics company overview' }));

  assert.equal(emptyResearch.status, 'empty');
  assert.deepEqual(emptyResearch.signals, []);
  assert.equal(noSignal.status, 'empty');
  assert.deepEqual(noSignal.signals, []);
});

test('propagates failed upstream research without attempting classification', () => {
  const result = extractBusinessSignals({
    companyName,
    findings: [],
    sources: [],
    detectedAt,
    researchStatus: 'failed',
  });

  assert.equal(result.status, 'failed');
  assert.deepEqual(result.signals, []);
});

test('classifies a concrete gateway capacity expansion as market expansion', () => {
  const result = extractBusinessSignals(makeInput({
    title: 'Acme Logistics expands its Nagpur gateway by 40 percent',
  }));

  assert.equal(result.signals[0].signalType, 'market-expansion');
});