import { ProspectForm } from '@/components/prospects/prospect-form';
import { SyntheticDemoPanel } from '@/components/prospects/synthetic-demo-panel';

export default function NewProspectPage() {
  return (
    <div>
      <div className="mb-7">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4052d6]">Prospect research</p>
        <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-[#17181c] md:text-[32px]">New prospect</h1>
        <p className="mt-2 text-[13px] text-[#858992]">Add the context needed for evidence-based outreach preparation.</p>
      </div>
      <ProspectForm />
      <SyntheticDemoPanel />
    </div>
  );
}
