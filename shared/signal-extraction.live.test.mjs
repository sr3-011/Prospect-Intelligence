// Real Google News findings collected by the M3 stage on 1-2 January 2027. Not synthetic, never used by the app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { extractBusinessSignals, mergeRepeatedEvents } from './signal-extraction.ts';

const live = JSON.parse(readFileSync(new URL('./fixtures/live-research.json', import.meta.url), 'utf8'));
const workflow = JSON.parse(readFileSync(new URL('../n8n/workflows/Zamp Prospect Intelligence - Milestone 4 Integrated.json', import.meta.url), 'utf8'));
const extract = (run) => extractBusinessSignals({ ...run, detectedAt: run.collectedAt, researchStatus: 'completed' });
const ids = (result, type) => [...new Set(result.signals.filter((item) => item.signalType === type).flatMap((item) => item.evidence.map((reference) => reference.findingId)))].sort();
const rss = (...numbers) => numbers.map((number) => `finding_rss_${number}`).sort();

/** One-headline run, for wording variants. */
const headline = (companyName, title) => extract({
  companyName,
  collectedAt: '2027-01-02T00:00:00.000Z',
  findings: [{ findingId: 'f1', sourceId: 's1', title, snippet: '', publishedAt: '2027-01-01T00:00:00.000Z', evidenceType: 'fact', isStale: false, relevance: 'high' }],
  sources: [{ sourceId: 's1', url: 'https://news.example/1', title, sourceType: 'google-news-rss', retrievedAt: '2027-01-02T00:00:00.000Z', accessible: true, status: 'available' }],
}).signals.map((item) => item.signalType);

test('live Zepto research: every funding headline is found and nothing else', () => {
  const result = extract(live.zepto);
  assert.deepEqual(ids(result, 'funding'), rss(1, 3, 4, 5, 6, 8, 9, 10));
  assert.ok(result.signals.every((item) => item.signalType === 'funding'));
});

test('live Shadowfax research: leadership change is found and no funding is invented', () => {
  const result = extract(live.shadowfax);
  assert.deepEqual(ids(result, 'leadership-change'), rss(10));
  assert.deepEqual(ids(result, 'funding'), []);
});

test('live Swiggy and Shadowfax research: Zepto funding is not credited to them', () => {
  assert.deepEqual(ids(extract(live.swiggy), 'funding'), []);
  for (const companyName of ['Swiggy', 'Shadowfax']) {
    assert.deepEqual(ids(extract({ ...live.zepto, companyName }), 'funding'), []);
  }
});

test('live signals keep the source URL, title, snippet, date and finding ID', () => {
  for (const run of [live.zepto, live.shadowfax]) for (const signal of extract(run).signals) {
    for (const reference of signal.evidence) {
      const finding = run.findings.find((item) => item.findingId === reference.findingId);
      const source = run.sources.find((item) => item.sourceId === finding.sourceId);
      assert.deepEqual(reference, {
        findingId: finding.findingId, sourceId: source.sourceId, sourceUrl: source.url,
        title: finding.title, snippet: finding.snippet, publishedAt: finding.publishedAt, evidenceType: 'fact',
      });
    }
  }
});

test('the exported n8n node gives the same signals in a sandbox without the URL global', () => {
  const code = workflow.nodes.find((node) => node.name === 'Extract and Classify Signals').parameters.jsCode;
  for (const run of Object.values(live)) {
    const $json = { prospect: { companyName: run.companyName }, research: { ...run, status: 'completed' } };
    const [{ json }] = vm.runInNewContext(`(() => {${code}\n})()`, { $json });
    const summary = (signals) => signals.map((item) => `${item.signalId}|${item.classificationReason}|${item.evidence.map((reference) => reference.sourceUrl).join()}`);
    assert.deepEqual(summary([...json.signals]), summary(extract(run).signals));
  }
});

test('funding wording variants are recognised', () => {
  for (const title of [
    'Zepto raises Rs. 444 crore', 'Zepto raised over ₹444 crore from existing investors', 'Zepto closes funding round',
    'Zepto completes pre-IPO placement', 'Zepto secures investment from Glade Brook', 'Zepto secures Rs 444 crore in pre-IPO round',
    'Zepto Pvt. Ltd. raises $50 million', 'Zepto, the quick commerce app, raises $50 million', 'Swiggy slips as rival Zepto raises ₹444 crore',
  ]) assert.deepEqual(headline('Zepto', title), ['funding'], title);
});

test('unrelated or non-funding events are not credited to the prospect', () => {
  for (const title of [
    'Zepto shares fall after Swiggy raises ₹444 crore', 'Zepto Shares Fall, Swiggy Raises ₹444 Crore', 'Zepto slips and Swiggy raises ₹444 crore',
    'Zepto investor Glade Brook raises $1 billion', 'Zepto leads Swiggy funding round', 'Zepto plans pre-IPO placement',
    'Zepto raises Rs 10 handling fee', 'Zepto raises growth concerns', 'Zepto raises concerns over foreign investment',
    'Zepto secures ₹500 crore contract', 'Zepto in focus | Swiggy raises ₹444 crore', 'Zepto in focus&nbsp;&nbsp;MintSwiggy raises ₹444 crore',
    'Swiggy raises ₹444 crore; Zepto watches',
  ]) assert.ok(!headline('Zepto', title).includes('funding'), title);
});

const duplicates = JSON.parse(readFileSync(new URL('./fixtures/live-zepto-duplicate-signals.json', import.meta.url), 'utf8'));

/** Several one-headline articles about Zepto; `day` is the January 2027 publication day. */
const articles = (...items) => extract({
  companyName: 'Zepto',
  collectedAt: '2027-02-01T00:00:00.000Z',
  findings: items.map(([title, day], index) => ({
    findingId: `f${index}`, sourceId: `s${index}`, title, snippet: '', evidenceType: 'fact', isStale: false, relevance: 'high',
    ...(day ? { publishedAt: `2027-01-${String(day).padStart(2, '0')}T00:00:00.000Z` } : {}),
  })),
  sources: items.map(([title], index) => ({
    sourceId: `s${index}`, url: `https://news.example/${index}`, title, sourceType: 'google-news-rss', retrievedAt: '2027-02-01T00:00:00.000Z', accessible: true, status: 'available',
  })),
}).signals;

test('the 17 live duplicate Zepto signals become one event that keeps every article', () => {
  assert.equal(duplicates.length, 17);
  const merged = mergeRepeatedEvents(duplicates);
  assert.equal(merged.length, 1);
  const findingIds = (signals) => [...new Set(signals.flatMap((item) => item.evidence.map((reference) => reference.findingId)))].sort();
  assert.deepEqual(findingIds(merged), findingIds(duplicates));
  assert.equal(merged[0].evidence.length, findingIds(duplicates).length);
  assert.equal(new Set(merged[0].evidence.map((reference) => reference.sourceUrl)).size, merged[0].evidence.length);
  assert.match(merged[0].title, /^Zepto raises Rs 444 cr/i);
  assert.equal(merged[0].evidence[0].title, merged[0].title);
  assert.deepEqual(merged[0].businessImpact.evidenceIds, merged[0].evidence.map((reference) => reference.findingId));
  assert.deepEqual(mergeRepeatedEvents(merged), merged);
  assert.deepEqual(mergeRepeatedEvents([...duplicates].reverse()).length, 1);
});

test('live runs give one signal per event', () => {
  assert.equal(extract(live.zepto).signals.length, 1);
  assert.equal(extract(live.shadowfax).signals.length, 1);
});

test('reports of the same event merge', () => {
  for (const items of [
    [['Zepto raises Rs 444 crore', 1], ['Zepto raises ₹444.36 Cr in pre-IPO placement', 3]],
    [['Zepto raises ₹444 crore', 1], ['Zepto closes funding round', 2]],
    [['Zepto acquires North Parcel, shares jump', 1], ['Zepto acquires logistics firm North Parcel for $5 million', 2]],
    [['Zepto appoints Jordan Lee as Chief Technology Officer', 1], ['Zepto appoints Jordan Lee to lead technology', 2]],
    [['Zepto plans to hire 500 employees', 1], ['Zepto adds 500 jobs', 2]],
    [['Zepto opens new hub - Mint', 1], ['Zepto opens new hub - Inc42', 2]],
    [['Zepto raises ₹444 crore', 1], ['Zepto raises ₹444 crore', 1]],
  ]) {
    const signals = articles(...items);
    assert.equal(signals.length, 1, JSON.stringify(items));
    assert.equal(signals[0].evidence.length, 2, JSON.stringify(items));
  }
});

test('genuinely different events stay separate', () => {
  for (const items of [
    [['Zepto raises ₹444 crore', 1], ['Zepto raises ₹900 crore', 2]],
    [['Zepto raises ₹444 crore', 1], ['Zepto raises ₹444 crore', 28]].map(([title, day]) => [`${title} ${day}`, day]),
    [['Zepto raises $50 million', 1], ['Zepto raises ₹50 million', 2]],
    [['Zepto closes Series B', 1], ['Zepto closes Series C', 2]],
    [['Zepto raises ₹444 crore', 1], ['Zepto closes funding round', 12]],
    [['Zepto raises ₹444 crore', 1], ['Zepto closes funding round']],
    [['Zepto acquires North Parcel', 1], ['Zepto acquires RailCo', 1]],
    [['Zepto appoints Jordan Lee as director', 1], ['Zepto appoints Priya Rao as director', 1]],
    [['Zepto director Jordan Lee resigns as director', 1], ['Zepto director Priya Rao resigns as director', 1]],
    [['Zepto launches same-day delivery service in Pune', 1], ['Zepto launches same-day delivery service in Delhi', 1]],
    [['Zepto expands into Pune', 1], ['Zepto expands into Delhi', 1]],
    [['Zepto partners with RailCo', 1], ['Zepto acquires RailCo', 1]],
  ]) assert.equal(articles(...items).length, 2, JSON.stringify(items));
});

test('a vague report that could belong to two events is not merged into either', () => {
  assert.equal(articles(['Zepto raises ₹444 crore', 1], ['Zepto raises ₹900 crore', 1], ['Zepto closes funding round', 1]).length, 3);
});
