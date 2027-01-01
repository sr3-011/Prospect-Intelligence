'use client';

import dynamic from 'next/dynamic';

const ReviewWorkspace = dynamic(
  () => import('@/components/workflow/review-workspace').then((module) => module.ReviewWorkspace),
  { ssr: false, loading: () => <div className="py-10 text-[12px] text-[#858992]">Loading review workspace…</div> },
);

export default function ReviewPage() {
  return <ReviewWorkspace />;
}
