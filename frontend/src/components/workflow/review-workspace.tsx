'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, Pencil, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-react';
import Link from 'next/link';
import type { EmailDraft, ReviewApproval, SignalComponentScores } from '../../../../shared/contracts';
import {
  FIT_WEIGHTS,
  createPendingApproval,
  decideApproval,
  editApprovalEmail,
  generatePersonalizedEmail,
  isHttpUrl,
  restoreApproval,
  scoreProspectSignals,
  validateEmailClaims,
} from '../../../../shared/prospect-pipeline';
import { loadReviewApproval, saveReviewApproval } from '@/services/review-approval';
import { parseReviewEnvelope, readStoredReview, signalsForRun, subscribeToReview, type ReviewEnvelope } from '@/services/review-session';

const FACTORS: Array<{ key: keyof SignalComponentScores; label: string; reason: string }> = [
  { key: 'businessProblemAlignment', label: 'Business problem alignment', reason: 'Share of value-proposition terms found in the cited research.' },
  { key: 'productValuePropositionAlignment', label: 'Solution alignment', reason: 'Share of product and value-proposition terms found in the research and inferred opportunity.' },
  { key: 'signalRelevance', label: 'Signal relevance', reason: 'How explicitly the source reports the event, and how recent it is.' },
  { key: 'evidenceConfidence', label: 'Evidence confidence', reason: 'Strength of the company-to-event link in the source.' },
];

const CARD = 'rounded-2xl border border-[#e7e8ec] bg-white';
const SECONDARY_BUTTON = 'inline-flex items-center gap-2 rounded-lg border border-[#e3e5e9] px-4 py-2 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-40';
const PRIMARY_BUTTON = 'inline-flex items-center gap-2 rounded-lg bg-[#17181c] px-4 py-2 text-[11px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40';

function statusClass(status: string): string {
  if (status === 'supported' || status === 'approved' || status === 'high-fit') return 'border-[#cfe6d7] bg-[#f1f8f4] text-[#427258]';
  if (status === 'unsupported' || status === 'unverifiable' || status === 'rejected' || status === 'low-fit') return 'border-[#f1d4d4] bg-[#fef0f0] text-[#b54a45]';
  return 'border-[#e6dfc7] bg-[#fbf8ee] text-[#8a7331]';
}

function Badge({ status }: { status: string }) {
  return <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusClass(status)}`}>{status}</span>;
}

function SourceLink({ url, children }: { url: string; children: React.ReactNode }) {
  if (!isHttpUrl(url)) return <span className="text-[11px]">{children}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mt-2 flex items-start gap-2 text-[11px] text-[#4052d6] underline">
      <ExternalLink size={13} className="mt-0.5 shrink-0" /><span className="break-words">{children}</span>
    </a>
  );
}

function formatDate(value?: string): string {
  return value && Number.isFinite(Date.parse(value)) ? value.slice(0, 10) : 'date not supplied';
}

export function ReviewWorkspace() {
  // Subscribing (rather than reading once) keeps a preserved /review route from showing an earlier run.
  const stored = useSyncExternalStore(subscribeToReview, readStoredReview, () => null);
  const envelope = useMemo(() => parseReviewEnvelope(stored), [stored]);

  if (!envelope) {
    return (
      <section className={`${CARD} p-6`}>
        <p className="text-[12px] font-semibold">No prospect run loaded</p>
        <p className="mt-2 text-[12px] text-[#858992]">Submit a prospect, or open a synthetic demo, to start a review.</p>
        <Link href="/prospects/new" className="mt-4 inline-flex text-[12px] font-semibold text-[#4052d6]">Back to prospect form</Link>
      </section>
    );
  }
  return <ReviewRun key={envelope.payload.run_id} envelope={envelope} />;
}

function ReviewRun({ envelope }: { envelope: ReviewEnvelope }) {
  const { payload } = envelope;
  const { prospect, research } = payload;
  const signals = useMemo(() => signalsForRun(payload), [payload]);
  const scoring = useMemo(() => scoreProspectSignals(prospect, signals), [prospect, signals]);
  const validate = (email: EmailDraft) =>
    validateEmailClaims(email, prospect, research?.findings ?? [], research?.sources ?? [], undefined, signals);

  const [approval, setApproval] = useState<ReviewApproval>(() => {
    const saved = loadReviewApproval(payload.run_id);
    if (saved?.reviewedEmail) return restoreApproval(saved, validate(saved.reviewedEmail));
    const draft = generatePersonalizedEmail(prospect, scoring, signals).draft ?? null;
    return createPendingApproval(payload.run_id, draft, draft ? validate(draft) : null);
  });
  const [editing, setEditing] = useState<{ subject: string; body: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const draft = approval.reviewedEmail;
  const validation = draft ? validate(draft) : null;
  const generation = draft ? null : generatePersonalizedEmail(prospect, scoring, signals);

  function persist(next: ReviewApproval) {
    setApproval(next);
    setNotice(saveReviewApproval(next) ? null : 'This browser refused storage, so the review state will be lost on reload.');
  }

  function saveEdit() {
    if (!draft || !editing) return;
    const edited = { ...draft, ...editing };
    persist(editApprovalEmail(approval, edited, validate(edited)));
    setEditing(null);
  }

  function regenerateDraft() {
    const result = generatePersonalizedEmail(prospect, scoring, signals);
    if (!result.draft) return;
    persist(editApprovalEmail(approval, result.draft, validate(result.draft)));
    setEditing(null);
  }

  const canApprove = Boolean(validation?.isReviewReady) && approval.approvalStatus === 'pending' && !editing;

  return (
    <div className="space-y-5">
      {envelope.origin === 'synthetic-demo' && (
        <div role="note" className="rounded-xl border border-[#e6c982] bg-[#fff9e8] px-4 py-3 text-[11px] font-bold tracking-wide text-[#80621c]">SYNTHETIC DEMO DATA · Fictional company and sources, not live research</div>
      )}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4052d6]">Human review</p>
          <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-[#17181c]">Prospect brief</h1>
          <p className="mt-2 text-[13px] text-[#858992]">{prospect.prospectName} · {prospect.jobDesignation} · {prospect.companyName}</p>
        </div>
        <span role="status" aria-label="Approval status" className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${statusClass(approval.approvalStatus)}`}>{approval.approvalStatus}</span>
      </header>

      <section className={`grid gap-4 p-5 md:grid-cols-3 ${CARD}`}>
        {[
          ['Product or service', prospect.productOrService],
          ['Value proposition', prospect.valueProposition],
          ['Company website', prospect.companyWebsite || 'not supplied'],
          ['Research status', research?.status ?? 'not returned by webhook'],
          ['Findings / signals', `${research?.findings.length ?? 0} / ${signals.length}`],
          ['Run ID', payload.run_id],
        ].map(([label, value]) => (
          <div key={label}><p className="text-[10px] font-semibold uppercase tracking-wide text-[#6b74c8]">{label}</p><p className="mt-1 break-words text-[12px] font-semibold">{value}</p></div>
        ))}
      </section>

      {!research && (
        <section className="rounded-2xl border border-[#e6dfc7] bg-[#fbf8ee] p-5 text-[12px] text-[#776733]">
          <div className="flex items-center gap-2 font-semibold"><AlertCircle size={16} />Research was not returned</div>
          <p className="mt-2">The webhook accepted the prospect but returned no research, which is how the Milestone 2 webhook behaves. Set NEXT_PUBLIC_N8N_M4_WEBHOOK_URL to the integrated M4 workflow.</p>
        </section>
      )}

      <section aria-label="Fit score" className={CARD}>
        <div className="border-b border-[#eceef1] px-5 py-4">
          <h2 className="text-[14px] font-semibold">Fit score and business signals</h2>
          <p className="mt-1 text-[11px] text-[#999ca4]">Explainable word-match heuristic, not a probability.</p>
        </div>
        {scoring.status === 'insufficient-evidence' ? (
          <div className="p-5 text-[12px] text-[#777b85]"><strong>Insufficient evidence.</strong> {scoring.message}</div>
        ) : (
          <div className="divide-y divide-[#f0f1f3]">
            {scoring.scores.map((score) => {
              const signal = signals.find((item) => item.signalId === score.signalId);
              return (
                <article key={score.signalId} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6b74c8]">{signal?.signalType.replaceAll('-', ' ')}{score.signalId === scoring.strongestSignalId ? ' · strongest match, used in email' : ''}{signal?.isStale ? ' · stale' : ''}</p>
                      <h3 className="mt-1 text-[13px] font-semibold">{signal?.title}</h3>
                    </div>
                    <div className="text-right"><p className="mb-1 text-[22px] font-semibold">{score.overallScore}<span className="text-[11px] text-[#999ca4]"> / 100</span></p><Badge status={score.fitStatus} /></div>
                  </div>
                  <table className="mt-4 w-full text-left text-[11px]">
                    <thead className="text-[10px] text-[#999ca4]"><tr><th className="py-1 font-semibold">Factor</th><th className="font-semibold">Score</th><th className="font-semibold">Weight</th><th className="font-semibold">Points</th></tr></thead>
                    <tbody>
                      {FACTORS.map(({ key, label, reason }) => (
                        <tr key={key} className="border-t border-[#f0f1f3] align-top">
                          <td className="py-2 pr-3"><span className="font-medium">{label}</span><span className="block text-[10px] text-[#777b85]">{reason}</span></td>
                          <td className="py-2">{score.componentScores[key]}</td>
                          <td className="py-2">{Math.round(FIT_WEIGHTS[key] * 100)}%</td>
                          <td className="py-2">{(score.componentScores[key] * FIT_WEIGHTS[key]).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 text-[11px] leading-5 text-[#777b85]">{score.matchedProblem ?? 'No value-proposition terms appear in the cited research.'}</p>
                  {signal && <p className="mt-1 text-[11px] leading-5 text-[#777b85]"><strong>Inference:</strong> {signal.businessImpact.statement} {signal.recommendedOpportunity.statement}</p>}
                  {signal && <p className="mt-1 text-[11px] leading-5 text-[#777b85]"><strong>Why this signal:</strong> {signal.classificationReason}</p>}
                  {score.evidenceReferences.map((reference) => <SourceLink key={reference.findingId} url={reference.sourceUrl}>{reference.title} · {formatDate(reference.publishedAt)}</SourceLink>)}
                </article>
              );
            })}
          </div>
        )}
        {research && research.findings.length > 0 && (
          <details className="border-t border-[#eceef1] px-5 py-4 text-[11px]">
            <summary className="cursor-pointer font-semibold">All collected research ({research.findings.length})</summary>
            {research.findings.map((finding) => (
              <SourceLink key={finding.findingId} url={research.sources.find((source) => source.sourceId === finding.sourceId)?.url ?? ''}>{finding.title} · {formatDate(finding.publishedAt)}</SourceLink>
            ))}
          </details>
        )}
      </section>

      {draft && validation ? (
        <section aria-label="Email review" className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceef1] px-5 py-4">
            <div><h2 className="text-[14px] font-semibold">Email review</h2><p className="mt-1 text-[11px] text-[#999ca4]">{draft.generationStatus} draft · {(editing?.body ?? draft.body).trim().split(/\s+/).filter(Boolean).length} words · no email is sent</p></div>
            <div className="flex gap-2">
              {!editing && <button type="button" onClick={() => setEditing({ subject: draft.subject, body: draft.body })} className={SECONDARY_BUTTON}><Pencil size={13} />Edit email</button>}
              <button type="button" onClick={regenerateDraft} className={SECONDARY_BUTTON}><RotateCcw size={13} />Regenerate draft</button>
            </div>
          </div>
          <div className="space-y-4 p-5">
            <label className="block text-[11px] font-medium text-[#686b74]">Subject<input className="field mt-2" readOnly={!editing} value={editing?.subject ?? draft.subject} onChange={(event) => setEditing((current) => current && { ...current, subject: event.target.value })} /></label>
            <label className="block text-[11px] font-medium text-[#686b74]">Email body<textarea className="field mt-2 min-h-[340px] resize-y py-3 leading-6" readOnly={!editing} value={editing?.body ?? draft.body} onChange={(event) => setEditing((current) => current && { ...current, body: event.target.value })} /></label>
            {editing && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <p className="mr-auto text-[11px] text-[#8a7331]">Unsaved edits. Saving returns the draft to pending and rechecks every claim.</p>
                <button type="button" onClick={() => setEditing(null)} className={SECONDARY_BUTTON}>Cancel</button>
                <button type="button" onClick={saveEdit} className={PRIMARY_BUTTON}>Save and revalidate</button>
              </div>
            )}

            <div role="region" aria-label="Claim validation" className="rounded-xl border border-[#e7e8ec] p-4">
              <div className="flex items-center justify-between gap-3"><h3 className="text-[12px] font-semibold">Claim validation{editing ? ' (last saved version)' : ''}</h3><Badge status={validation.validationStatus} /></div>
              <p className="mt-1 text-[10px] text-[#999ca4]">Your own offering text and the prospect details you entered are not checked against research.</p>
              {validation.claims.map((claim) => (
                <div key={claim.claimText} className="mt-3 border-t border-[#f0f1f3] pt-3">
                  <div className="flex items-start justify-between gap-3"><p className="text-[11px] font-medium">{claim.claimText}</p><Badge status={claim.status} /></div>
                  <p className="mt-1 text-[10px] text-[#777b85]">{claim.explanation}</p>
                  {claim.supportingSourceUrls.map((url) => <SourceLink key={url} url={url}>{new URL(url).hostname} source</SourceLink>)}
                </div>
              ))}
              {!validation.claims.length && <p className="mt-3 text-[11px] text-[#777b85]">No factual claims found. Approval needs at least one evidence-backed claim.</p>}
              {validation.warnings.map((warning) => <p key={warning} className="mt-3 text-[11px] text-[#a14640]">{warning}</p>)}
            </div>
            <p className="text-[10px] text-[#777b85]">{draft.personalisationBasis}</p>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[#eceef1] pt-4">
              <button type="button" onClick={() => persist(decideApproval(approval, 'rejected', validation))} disabled={Boolean(editing) || approval.approvalStatus === 'rejected'} className={SECONDARY_BUTTON}><ThumbsDown size={14} />Reject</button>
              <button type="button" onClick={() => persist(decideApproval(approval, 'approved', validation))} disabled={!canApprove} className={PRIMARY_BUTTON}><ThumbsUp size={14} />Approve</button>
            </div>
            {!editing && approval.approvalStatus === 'approved' && <p className="text-right text-[11px] text-[#427258]"><CheckCircle2 size={13} className="mr-1 inline" />Approved and ready to send manually. Nothing has been sent.</p>}
            {!editing && approval.approvalStatus === 'rejected' && <p className="text-right text-[11px] text-[#b54a45]">Rejected. This draft must not be sent. Edit or regenerate it to review again.</p>}
            {notice && <p role="alert" className="text-right text-[11px] text-[#b54a45]">{notice}</p>}
          </div>
        </section>
      ) : (
        <section aria-label="Email review" className="rounded-2xl border border-[#e6dfc7] bg-[#fbf8ee] p-5 text-[12px] text-[#776733]">
          <div className="flex items-center gap-2 font-semibold"><AlertCircle size={16} />Personalised draft unavailable</div>
          <p className="mt-2">{generation?.message} No email was generated, so there is nothing to approve.</p>
        </section>
      )}
      <div className="flex justify-end"><Link href="/prospects/new" className="text-[11px] font-medium text-[#777b85]">Back to prospect input</Link></div>
    </div>
  );
}
