'use client';

import { useState } from 'react';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Globe2, LoaderCircle, UserRound } from 'lucide-react';
import Link from 'next/link';
import { ProspectWebhookError, submitProspectToWebhook, type ProspectWebhookSuccess, type ProspectWebhookValidationError } from '@/services/prospect-webhook';
import { useRouter } from 'next/navigation';
import { saveReviewEnvelope } from '@/services/review-session';

const initialData = {
  prospectName: '',
  companyName: '',
  jobDesignation: '',
  companyWebsite: '',
  productOrService: '',
  valueProposition: '',
};

export function ProspectForm() {
  const router = useRouter();
  const [form, setForm] = useState(initialData);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationDetails, setValidationDetails] = useState<ProspectWebhookValidationError | null>(null);
  const [success, setSuccess] = useState<ProspectWebhookSuccess | null>(null);

  function update(field: keyof typeof initialData, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
    setValidationDetails(null);
    setSuccess(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const missingFields = [
      ['prospectName', 'Prospect name'],
      ['jobDesignation', 'Job designation'],
      ['companyName', 'Company'],
      ['productOrService', 'Product or service'],
      ['valueProposition', 'Value proposition'],
    ].filter(([field]) => !form[field as keyof typeof initialData].trim());

    if (missingFields.length > 0) {
      setSuccess(null);
      setValidationDetails(null);
      setError(`Missing required field${missingFields.length > 1 ? 's' : ''}: ${missingFields.map(([, label]) => label).join(', ')}.`);
      return;
    }

    if (form.companyWebsite.trim()) {
      try {
        const parsed = new URL(form.companyWebsite.trim());
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      } catch {
        setSuccess(null);
        setValidationDetails(null);
        setError('Company website must be a valid HTTP or HTTPS URL.');
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setValidationDetails(null);
    setSuccess(null);

    try {
      const result = await submitProspectToWebhook(form);
      setSuccess(result);
      saveReviewEnvelope({ origin: 'live', payload: result });
      router.push('/review');
    } catch (caught) {
      if (caught instanceof ProspectWebhookError) {
        setError(caught.message);
        setValidationDetails(caught.details);
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#e7e8ec] bg-white">
          <div className="flex items-center gap-3 border-b border-[#eceef1] px-5 py-4 md:px-6">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-[#eceefe] text-[#4052d6]"><UserRound size={16} /></div>
            <div>
              <h2 className="text-[14px] font-semibold">Prospect details</h2>
              <p className="text-[11px] text-[#999ca4]">Who are you preparing to reach?</p>
            </div>
          </div>
          <div className="grid gap-5 p-5 md:grid-cols-2 md:p-6">
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Prospect name <span className="text-[#4052d6]">*</span>
              <input required value={form.prospectName} onChange={(e) => update('prospectName', e.target.value)} placeholder="e.g. Maya Chen" className="field" />
            </label>
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Job designation <span className="text-[#4052d6]">*</span>
              <input required value={form.jobDesignation} onChange={(e) => update('jobDesignation', e.target.value)} placeholder="e.g. VP of Operations" className="field" />
            </label>
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Company <span className="text-[#4052d6]">*</span>
              <input required value={form.companyName} onChange={(e) => update('companyName', e.target.value)} placeholder="e.g. Northstar Logistics" className="field" />
            </label>
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Company website
              <div className="relative">
                <Globe2 size={15} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[#a2a4ab]" />
                <input type="url" value={form.companyWebsite} onChange={(e) => update('companyWebsite', e.target.value)} placeholder="https://company.com" className="field field-with-icon" />
              </div>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e7e8ec] bg-white">
          <div className="border-b border-[#eceef1] px-5 py-4 md:px-6">
            <h2 className="text-[14px] font-semibold">Offer context</h2>
            <p className="mt-0.5 text-[11px] text-[#999ca4]">Describe what you are offering and why it matters.</p>
          </div>
          <div className="space-y-5 p-5 md:p-6">
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Product or service <span className="text-[#4052d6]">*</span>
              <input required value={form.productOrService} onChange={(e) => update('productOrService', e.target.value)} placeholder="e.g. Operational workflow automation" className="field" />
            </label>
            <label className="space-y-2 text-[12px] font-medium text-[#555963]">
              Value proposition <span className="text-[#4052d6]">*</span>
              <textarea required rows={5} value={form.valueProposition} onChange={(e) => update('valueProposition', e.target.value)} placeholder="Explain the business outcome your offering enables..." className="field resize-none py-3" />
            </label>
          </div>
        </section>
      </div>

      <aside className="h-fit rounded-2xl border border-[#e7e8ec] bg-white p-5 xl:sticky xl:top-[98px]">
        <p className="text-[12px] font-semibold">Input checklist</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-2.5 text-[11px] text-[#747780]">
            <div className={`grid h-5 w-5 place-items-center rounded-full ${form.prospectName && form.jobDesignation ? 'bg-[#e8f5ed] text-[#3d8060]' : 'border border-[#e1e3e7] text-[#bbbfc6]'}`}>{form.prospectName && form.jobDesignation ? <Check size={12} /> : <span className="h-1 w-1 rounded-full bg-current" />}</div>
            Prospect identity
          </div>
          <div className="flex items-center gap-2.5 text-[11px] text-[#747780]">
            <div className={`grid h-5 w-5 place-items-center rounded-full ${form.companyName ? 'bg-[#e8f5ed] text-[#3d8060]' : 'border border-[#e1e3e7] text-[#bbbfc6]'}`}>{form.companyName ? <Check size={12} /> : <span className="h-1 w-1 rounded-full bg-current" />}</div>
            Company context
          </div>
          <div className="flex items-center gap-2.5 text-[11px] text-[#747780]">
            <div className={`grid h-5 w-5 place-items-center rounded-full ${form.productOrService ? 'bg-[#e8f5ed] text-[#3d8060]' : 'border border-[#e1e3e7] text-[#bbbfc6]'}`}>{form.productOrService ? <Check size={12} /> : <span className="h-1 w-1 rounded-full bg-current" />}</div>
            Product offering
          </div>
          <div className="flex items-center gap-2.5 text-[11px] text-[#747780]">
            <div className={`grid h-5 w-5 place-items-center rounded-full ${form.valueProposition ? 'bg-[#e8f5ed] text-[#3d8060]' : 'border border-[#e1e3e7] text-[#bbbfc6]'}`}>{form.valueProposition ? <Check size={12} /> : <span className="h-1 w-1 rounded-full bg-current" />}</div>
            Value proposition
          </div>
        </div>

        {submitting && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#dde1fb] bg-[#f7f8ff] p-3 text-[11px] text-[#5864b9]">
            <LoaderCircle size={14} className="animate-spin" />
            Sending request to n8n…
          </div>
        )}

        {success && (
          <div className="mt-5 rounded-xl border border-[#cfe6d7] bg-[#f1f8f4] p-3 text-[11px] leading-5 text-[#427258]">
            <div className="mb-1 flex items-center gap-2 font-semibold"><CheckCircle2 size={14} />Workflow accepted</div>
            <p>Run ID: <span className="break-all font-mono text-[10px]">{success.run_id}</span></p>
            <p>Status: <strong>{success.status}</strong></p>
            <p>Stage: {success.current_stage}</p>
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-[#f1d4d4] bg-[#fef0f0] p-3 text-[11px] leading-5 text-[#b54a45]">
            <div className="mb-1 flex items-center gap-2 font-semibold"><AlertCircle size={14} />Submission failed</div>
            <p>{error}</p>
            {validationDetails?.errors.map((detail) => (
              <p key={`${detail.code}-${detail.field ?? ''}`} className="mt-1">• {detail.message}</p>
            ))}
          </div>
        )}

        {!submitting && !success && !error && (
          <p className="mt-5 text-[11px] leading-5 text-[#999ca4]">Required fields must be complete. Company website is optional.</p>
        )}

        <button type="submit" disabled={submitting} className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#17181c] text-[12px] font-semibold text-white transition hover:bg-[#303238] disabled:cursor-not-allowed disabled:opacity-60">
          {submitting ? <LoaderCircle size={15} className="animate-spin" /> : null}
          {submitting ? 'Submitting…' : 'Submit prospect'}
        </button>
        <Link href="/" className="mt-3 flex h-9 items-center justify-center gap-1 text-[11px] font-medium text-[#777b85]"><ArrowLeft size={13} />Back to overview</Link>
      </aside>
    </form>
  );
}
