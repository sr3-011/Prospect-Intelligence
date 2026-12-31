import Link from 'next/link';
import { ArrowUpRight, Clock3 } from 'lucide-react';

const sampleRuns = [
	{
		company: 'Northstar Logistics',
		prospect: 'Maya Chen',
		role: 'VP Operations',
		status: 'Review ready',
		time: '18 min ago',
		initials: 'NL',
	},
	{
		company: 'Arcwell Health',
		prospect: 'Daniel Okafor',
		role: 'Chief Technology Officer',
		status: 'Completed',
		time: 'Yesterday',
		initials: 'AH',
	},
	{
		company: 'Meridian Energy',
		prospect: 'Sophia Reyes',
		role: 'Director, Procurement',
		status: 'Review ready',
		time: '2 days ago',
		initials: 'ME',
	},
];

export function RecentRuns() {
	return (
		<section className="overflow-hidden rounded-2xl border border-[#e7e8ec] bg-white">
			<div className="flex items-center justify-between border-b border-[#eceef1] px-5 py-4">
				<div>
					<h2 className="text-[14px] font-semibold">Recent activity</h2>
					<p className="mt-0.5 text-[11px] text-[#999ca4]">Sample data preview</p>
				</div>
				<Link
					href="/history"
					className="flex items-center gap-1 text-[12px] font-medium text-[#4052d6] hover:text-[#3142bd]"
				>
					View all <ArrowUpRight size={13} />
				</Link>
			</div>
			<div className="divide-y divide-[#f0f1f3]">
				{sampleRuns.map((run) => (
					<div key={run.company} className="flex items-center gap-3 px-5 py-4">
						<div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#e8e9ed] bg-[#fafafa] text-[11px] font-semibold text-[#62656e]">
							{run.initials}
						</div>
						<div className="min-w-0 flex-1">
							<p className="truncate text-[13px] font-semibold">{run.company}</p>
							<p className="mt-0.5 truncate text-[11px] text-[#9699a2]">
								{run.prospect} · {run.role}
							</p>
						</div>
						<div className="hidden items-center gap-1.5 text-[11px] text-[#9699a2] sm:flex">
							<Clock3 size={12} />
							{run.time}
						</div>
						<span className="rounded-full border border-[#dde1fb] bg-[#f5f6ff] px-2.5 py-1 text-[10px] font-semibold text-[#5864b9]">
							{run.status}
						</span>
					</div>
				))}
			</div>
		</section>
	);
}
