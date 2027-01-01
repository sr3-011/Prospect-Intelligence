import './setup-dom';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ReviewWorkspace } from '@/components/workflow/review-workspace';
import { saveReviewEnvelope, type ReviewEnvelope } from '@/services/review-session';
import { createSyntheticReview } from '@/services/synthetic-demo';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const status = () => screen.getByRole('status', { name: 'Approval status' }).textContent;
const body = () => screen.getByLabelText<HTMLTextAreaElement>('Email body');
const claims = () => within(screen.getByRole('region', { name: 'Claim validation' }));

function open(envelope: ReviewEnvelope = createSyntheticReview('valid-signal')) {
  saveReviewEnvelope(envelope);
  render(<ReviewWorkspace />);
  return envelope;
}

function saveBody(value: string) {
  click('Edit email');
  fireEvent.change(body(), { target: { value } });
  click('Save and revalidate');
}

test('valid signal shows prospect, score factors, evidence, email and claims, starting as pending', () => {
  open();
  assert.match(screen.getByRole('note').textContent ?? '', /SYNTHETIC DEMO DATA/);
  assert.ok(screen.getByText(/Maya Chen · VP Operations · Contoso Cargo/));
  for (const factor of ['Business problem alignment', 'Solution alignment', 'Signal relevance', 'Evidence confidence']) {
    assert.ok(screen.getAllByText(factor).length);
  }
  assert.ok(screen.getAllByRole('link').some((link) => link.getAttribute('href') === 'https://news.example/synthetic/valid-signal'));
  assert.match(body().value, /Contoso Cargo launches a same-day delivery service/);
  assert.ok(claims().getAllByText('supported').length);
  assert.equal(status(), 'pending');
  assert.equal(button('Approve').disabled, false);
});

test('approval is explicit, never says sent, and survives a reload', () => {
  open();
  click('Approve');
  assert.equal(status(), 'approved');
  assert.ok(screen.getByText(/ready to send manually\. Nothing has been sent/));
  cleanup();
  render(<ReviewWorkspace />);
  assert.equal(status(), 'approved');
});

test('editing after approval returns to pending, and an unsupported claim blocks approval until corrected', () => {
  open();
  const original = body().value;
  click('Approve');
  saveBody(`${original}\nContoso Cargo increased revenue by 40%.`);
  assert.equal(status(), 'pending');
  assert.ok(claims().getAllByText('unsupported').length);
  assert.equal(button('Approve').disabled, true);

  saveBody(original);
  assert.equal(claims().queryAllByText('unsupported').length, 0);
  assert.equal(status(), 'pending');
  click('Approve');
  assert.equal(status(), 'approved');
});

test('subject edits are validated, and approval is unavailable while edits are unsaved', () => {
  open();
  click('Edit email');
  assert.equal(button('Approve').disabled, true);
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Contoso Cargo lost 40% of its customers' } });
  click('Save and revalidate');
  assert.equal(button('Approve').disabled, true);
  assert.ok(claims().getByText('Contoso Cargo lost 40% of its customers'));
});

test('cancelling an edit keeps the saved draft and its approval', () => {
  open();
  const original = body().value;
  click('Approve');
  click('Edit email');
  fireEvent.change(body(), { target: { value: 'Changed' } });
  click('Cancel');
  assert.equal(body().value, original);
  assert.equal(status(), 'approved');
});

test('rejection blocks approval until the draft is regenerated', () => {
  open();
  click('Reject');
  assert.equal(status(), 'rejected');
  assert.equal(button('Approve').disabled, true);
  assert.ok(screen.getByText(/must not be sent/));
  click('Regenerate draft');
  assert.equal(status(), 'pending');
  assert.equal(button('Approve').disabled, false);
});

test('no-signal run shows insufficient evidence with no score, email or approval', () => {
  open(createSyntheticReview('no-signal'));
  assert.ok(screen.getByText('Insufficient evidence.'));
  assert.ok(screen.getByText('Personalised draft unavailable'));
  assert.equal(screen.queryByText('Business problem alignment'), null);
  assert.equal(screen.queryByLabelText('Email body'), null);
  assert.equal(screen.queryByRole('button', { name: 'Approve' }), null);
});

test('a live response without research stays empty and carries no synthetic label', () => {
  const { payload } = createSyntheticReview('valid-signal');
  open({ origin: 'live', payload: { ...payload, research: undefined, signals: undefined, signalExtraction: undefined } });
  assert.ok(screen.getByText('Research was not returned'));
  assert.ok(screen.getByText('Insufficient evidence.'));
  assert.equal(screen.queryByText(/SYNTHETIC DEMO DATA/), null);
  assert.equal(screen.queryByRole('button', { name: 'Approve' }), null);
});

test('a live M3 response with research but no signals is classified by the shared M4 extractor', () => {
  const { payload } = createSyntheticReview('valid-signal');
  open({ origin: 'live', payload: { ...payload, signals: undefined, signalExtraction: undefined } });
  assert.match(body().value, /launches a same-day delivery service/);
});

test('a new run replaces the previous one and starts pending', () => {
  open();
  click('Approve');
  act(() => saveReviewEnvelope(createSyntheticReview('valid-signal', new Date(Date.now() + 1000))));
  assert.equal(status(), 'pending');
});
