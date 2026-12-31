import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Play,
  Search,
  UserRound,
} from "lucide-react";

import { MetricCard } from "@/components/ui/metric-card";
import { RecentRuns } from "@/components/dashboard/recent-runs";

export default function Home() {
  return (
    <div>
      <div className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4052d6]">
            Operations overview
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.035em] text-[#17181c] md:text-[32px]">
            Good morning, Alex
          </h1>
          <p className="mt-2 text-[13px] text-[#858992]">
            Your prospect research workspace at a glance.
          </p>
        </div>
        <Link
          href="/prospects/new"
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#17181c] px-4 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#303238]"
        >
          New prospect <ArrowUpRight size={14} />
        </Link>
      </div>

      <div className="mb-5 rounded-xl border border-[#dde1fb] bg-[#f7f8ff] px-4 py-3 text-[11px] text-[#6670bd]">
        <strong className="font-semibold">Sample data preview.</strong> The
        metrics and recent activity below are illustrative and are not workflow
        results.
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total runs"
          value="24"
          detail="This month"
          icon={Play}
          accent
        />
        <MetricCard
          label="Completed"
          value="18"
          detail="75% completion rate"
          icon={CheckCircle2}
        />
        <MetricCard
          label="Failed runs"
          value="2"
          detail="Requires investigation"
          icon={CircleAlert}
        />
        <MetricCard
          label="Prospects researched"
          value="16"
          detail="Across 12 companies"
          icon={UserRound}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <RecentRuns />
        <section className="rounded-2xl border border-[#e7e8ec] bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-[14px] font-semibold">Research quality</h2>
              <p className="mt-0.5 text-[11px] text-[#999ca4]">
                Sample monthly signal
              </p>
            </div>
            <span className="rounded-full bg-[#edf7f1] px-2.5 py-1 text-[10px] font-semibold text-[#4d8066]">
              Healthy
            </span>
          </div>
          <div className="grid place-items-center py-3">
            <div className="relative grid h-[132px] w-[132px] place-items-center rounded-full bg-[conic-gradient(#6574d6_0_82%,#eceef2_82%_100%)]">
              <div className="grid h-[104px] w-[104px] place-items-center rounded-full bg-white text-center">
                <div>
                  <p className="text-[24px] font-semibold tracking-[-0.04em]">
                    82%
                  </p>
                  <p className="text-[10px] text-[#999ca4]">
                    evidence coverage
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#f0f1f3] pt-4">
            <div>
              <p className="text-[18px] font-semibold">6.8</p>
              <p className="mt-1 text-[10px] text-[#999ca4]">Avg. relevance</p>
            </div>
            <div>
              <p className="text-[18px] font-semibold">91%</p>
              <p className="mt-1 text-[10px] text-[#999ca4]">Source access</p>
            </div>
          </div>
        </section>
      </div>

      <section className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#e7e8ec] bg-[#17181c] p-5 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-[14px] font-semibold">
            Prepare a new prospect brief
          </p>
          <p className="mt-1 text-[11px] text-[#aeb0b7]">
            Enter company and offering context to begin.
          </p>
        </div>
        <Link
          href="/prospects/new"
          className="flex h-9 items-center gap-2 rounded-lg bg-white px-3.5 text-[11px] font-semibold text-[#17181c]"
        >
          <Search size={14} />
          Start research
        </Link>
      </section>
    </div>
  );
}
