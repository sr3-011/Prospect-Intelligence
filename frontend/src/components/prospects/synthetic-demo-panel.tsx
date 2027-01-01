'use client';

import { useRouter } from 'next/navigation';
import { saveReviewEnvelope } from '@/services/review-session';
import { createSyntheticReview, type SyntheticScenario } from '@/services/synthetic-demo';

export function SyntheticDemoPanel() {
  const router = useRouter();

  function open(scenario: SyntheticScenario) {
    saveReviewEnvelope(createSyntheticReview(scenario));
    router.push('/review');
  }

  const button = 'rounded-lg border border-[#e6c982] bg-white px-3 py-2 text-[11px] font-semibold text-[#80621c]';
  return (
    <section aria-label="Synthetic demo" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e6c982] bg-[#fff9e8] p-5 text-[#80621c]">
      <div>
        <h2 className="text-[12px] font-bold">SYNTHETIC DEMO DATA</h2>
        <p className="mt-1 text-[11px]">Fictional company and research. The webhook is not called and nothing is mixed with live results.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => open('valid-signal')}>Demo: valid signal</button>
        <button type="button" className={button} onClick={() => open('no-signal')}>Demo: no signal</button>
      </div>
    </section>
  );
}
