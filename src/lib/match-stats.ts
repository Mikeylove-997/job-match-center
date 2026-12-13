export type AnalysisLite = {
  jobId: number;
  resumeId: number;
  score: number;
  createdAt: Date;
};

export function analysisKey(jobId: number, resumeId: number): string {
  return `${jobId}:${resumeId}`;
}

export function latestPerJobResume<T extends AnalysisLite>(analyses: T[]): Map<string, T> {
  const latest = new Map<string, T>();
  for (const a of analyses) {
    const key = analysisKey(a.jobId, a.resumeId);
    const current = latest.get(key);
    if (!current || a.createdAt >= current.createdAt) latest.set(key, a);
  }
  return latest;
}

export function previousRun<T extends AnalysisLite>(analyses: T[], jobId: number, resumeId: number): T | null {
  const runs = analyses
    .filter((a) => a.jobId === jobId && a.resumeId === resumeId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return runs[1] ?? null;
}

export function bestAnalysis<T extends AnalysisLite>(candidates: T[]): T | null {
  let best: T | null = null;
  for (const c of candidates) {
    if (!best || c.score > best.score || (c.score === best.score && c.createdAt > best.createdAt)) {
      best = c;
    }
  }
  return best;
}
