import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  accent?: boolean;
}

export function MetricCard({ label, value, detail, icon: Icon, accent = false }: MetricCardProps) {
  return (
    <section className="rounded-2xl border border-[#e7e8ec] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.02)]">
      <div className="mb-5 flex items-center justify-between">
        <p className="text-[12px] font-medium text-[#7d818a]">{label}</p>
        <div className={`grid h-8 w-8 place-items-center rounded-lg ${accent ? 'bg-[#eceefe] text-[#4052d6]' : 'bg-[#f4f5f7] text-[#777b85]'}`}>
          <Icon size={16} strokeWidth={1.8} />
        </div>
      </div>
      <p className="text-[28px] font-semibold tracking-[-0.04em] text-[#17181c]">{value}</p>
      <p className="mt-1 text-[12px] text-[#999ca4]">{detail}</p>
    </section>
  );
}
