export type DashboardData = {
  totals: {
    jobs: number;
    analyzedJobs: number;
    applied: number;
    resumes: number;
    analyses: number;
    offers: number;
    avgBestScore: number | null;
  };
  statusCounts: Record<string, number>;
  verdictCounts: Record<string, number>;
  avgByTrack: { track: string; runs: number; avg: number | null }[];
  interviewStats: {
    applied: number;
    interviewReached: number;
    rate: number | null;
    byResume: { track: string; applied: number; interviewReached: number; rate: number | null }[];
    byScoreRange: { range: string; applied: number; interviewReached: number; rate: number | null }[];
  };
  weeklyAdds: { week: string; count: number }[];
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
