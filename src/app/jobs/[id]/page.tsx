import { Suspense } from "react";
import { JobDetail } from "@/components/jobs/JobDetail";

async function JobDetailLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JobDetail id={Number(id)} />;
}

export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="py-12 text-center text-sm text-zinc-500">Loading job…</p>}>
      <JobDetailLoader params={params} />
    </Suspense>
  );
}
