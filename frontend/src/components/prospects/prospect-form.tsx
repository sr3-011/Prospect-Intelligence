'use client';

import { useState } from 'react';
import { ArrowLeft, Check, Globe2, LoaderCircle, UserRound } from 'lucide-react';
import Link from 'next/link';

const initialData = {
  prospectName: '',
  companyName: '',
  jobDesignation: '',
  companyWebsite: '',
  productOrService: '',
  valueProposition: '',
};

export function ProspectForm() {
  const [form, setForm] = useState(initialData);
  const [submitted, setSubmitted] = useState(false);

  function update(field: keyof typeof initialData, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  const complete = Boolean(
    form.prospectName.trim() &&
    form.companyName.trim() &&
    form.jobDesignation.trim() &&
    form.productOrService.trim() &&
    form.valueProposition.trim()
  );

  return (
    <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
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
                <Globe2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a2a4ab]" />
                <input type="url" value={form.companyWebsite} onChange={(e) => update('companyWebsite', e.target.value)} placeholder="https://company.com" className="field pl-9" />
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
          {[
            ['Prospect identity', form.prospectName && form.jobDesignation],
            ['Company context', form.companyName],
            ['Product offering', form.productOrService],
            ['Value proposition', form.valueProposition],
          ].map(([label, ready]) => (
            <div key={String(label)} className="flex items-center gap-2.5 text-[11px] text-[#747780]">
              <div className={`grid h-5 w-5 place-items-center rounded-full ${ready ? 'bg-[#e8f5ed] text-[#3d8060]' : 'border border-[#e1e3e7] text-[#bbbfc6]'}`}>{ready ? <Check size={12} /> : <span className="h-1 w-1 rounded-full bg-current" />}</div>
              {label}
            </div>
          ))}
        </div>
        {submitted ? (
          <div className="mt-5 rounded-xl border border-[#dde1fb] bg-[#f7f8ff] p-3 text-[11px] leading-5 text-[#5864b9]">
            Form validated locally. Workflow submission is not connected yet.
          </div>
        ) : (
          <p className="mt-5 text-[11px] leading-5 text-[#999ca4]">Required fields must be complete before local validation.</p>
        )}
        <button type="submit" disabled={!complete} className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#17181c] text-[12px] font-semibold text-white transition hover:bg-[#303238] disabled:cursor-not-allowed disabled:opacity-40">
          {submitted ? <LoaderCircle size={15} /> : null}
          Validate prospect
        </button>
        <Link href="/" className="mt-3 flex h-9 items-center justify-center gap-1 text-[11px] font-medium text-[#777b85]"><ArrowLeft size={13} />Back to overview</Link>
      </aside>
    </form>
  );
}
