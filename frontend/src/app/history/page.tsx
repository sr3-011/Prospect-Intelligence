import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';

const runs = [
  { id: 'RUN-1048', company: 'Northstar Logistics', prospect: 'Maya Chen', status: 'Review ready', date: '31 Dec 2026, 10:42' },
  { id: 'RUN-1047', company: 'Arcwell Health', prospect: 'Daniel Okafor', status: 'Completed', date: '30 Dec 2026, 16:18' },
  { id: 'RUN-1046', company: 'Meridian Energy', prospect: 'Sophia Reyes', status: 'Needs review', date: '29 Dec 2026, 09:05' },
  { id: 'RUN-1045', company: 'Kanso Software', prospect: 'Ethan Park', status: 'Completed', date: '27 Dec 2026, 14:31' },
];

export default function HistoryPage() {
  return (
    <div>
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4052d6]">Workspace</p>
          <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-[#17181c] md:text-[32px]">Execution history</h1>
          <p className="mt-2 text-[13px] text-[#858992]">Sample records for the future persistent workflow history.</p>
        </div>
        <Link href="/prospects/new" className="hidden h-10 items-center gap-2 rounded-xl bg-[#17181c] px-4 text-[12px] font-semibold text-white sm:flex">New prospect <ArrowUpRight size={14} /></Link>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[#e7e8ec] bg-white">
        <div className="flex items-center justify-between border-b border-[#eceef1] px-5 py-4">
          <p className="text-[12px] font-medium">Sample runs <span className="ml-2 rounded-full bg-[#f1f2f5] px-2 py-0.5 text-[10px] text-[#858992]">4</span></p>
          <div className="relative hidden sm:block">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a2a4ab]" />
            <input aria-label="Search sample runs" placeholder="Search runs" className="field h-9 w-[220px] pl-9" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead className="border-b border-[#f0f1f3] text-[10px] uppercase tracking-[0.08em] text-[#999ca4]">
              <tr><th className="px-5 py-3 font-semibold">Run</th><th className="px-5 py-3 font-semibold">Prospect</th><th className="px-5 py-3 font-semibold">Status</th><th className="px-5 py-3 font-semibold">Created</th><th className="px-5 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-[#f0f1f3]">
              {runs.map((run) => (
                <tr key={run.id} className="text-[12px] transition hover:bg-[#fafafa]">
                  <td className="px-5 py-4 font-medium text-[#696c75]">{run.id}</td>
                  <td className="px-5 py-4"><p className="font-semibold">{run.company}</p><p className="mt-0.5 text-[11px] text-[#999ca4]">{run.prospect}</p></td>
                  <td className="px-5 py-4"><span className="rounded-full border border-[#e1e3e7] bg-[#fafafa] px-2.5 py-1 text-[10px] font-semibold text-[#62656e]">{run.status}</span></td>
                  <td className="px-5 py-4 text-[#858992]">{run.date}</td>
                  <td className="px-5 py-4"><button type="button" className="rounded-lg p-2 text-[#9a9da5] hover:bg-[#f1f2f4] hover:text-[#17181c]" aria-label={`Open ${run.id}`}><ArrowUpRight size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
