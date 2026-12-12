export type DashboardData = {
  totals: {
    jobs: number;
    analyzedJobs: number;
    resumes: number;
    analyses: number;
    offers: number;
    avgBestScore: number | null;
  };
  statusCounts: Record<string, number>;
  verdictCounts: Record<string, number>;
  timeline: { track: string; points: { date: string; score: number }[] }[];
  topGaps: { text: string; count: number }[];
  recentRuns: {
    id: number;
    jobId: number;
    roleTitle: string;
    companyName: string;
    resumeTrack: string;
    score: number;
    verdict: string;
    source: string;
    model: string;
    createdAt: string;
  }[];
};
