export type JobSummary = {
  id: number;
  roleTitle: string;
  link: string | null;
  location: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  company: { id: number; name: string; industry: string | null; location: string | null };
  best: {
    score: number;
    verdict: string;
    resumeId: number;
    resumeTrack: string;
    createdAt: string;
    prevScore: number | null;
  } | null;
};

export type ChecklistItemJson = {
  requirement: string;
  importance: "MUST_HAVE" | "NICE_TO_HAVE";
  status: "MET" | "PARTIAL" | "MISSING";
  evidence: string;
};

export type JobMatch = {
  resumeId: number;
  resumeTrack: string;
  prevScore: number | null;
  id: number;
  checklist: ChecklistItemJson[];
  strengths: string[];
  gaps: string[];
  fixes: string[];
  score: number;
  verdict: string;
  source: string;
  model: string;
  resumeUpdatedAt: string;
  createdAt: string;
};

export type HistoryRun = {
  id: number;
  resumeId: number;
  resumeTrack: string;
  checklist: ChecklistItemJson[];
  strengths: string[];
  gaps: string[];
  fixes: string[];
  score: number;
  verdict: string;
  source: string;
  model: string;
  resumeUpdatedAt: string;
  createdAt: string;
  resumeUpdatedSince: boolean;
};

export type JobDetailData = {
  job: {
    id: number;
    roleTitle: string;
    link: string | null;
    location: string | null;
    description: string;
    aiSummary: string | null;
    status: string;
    appliedDate: string | null;
    notes: string | null;
    createdAt: string;
    appliedResumeTrack: string | null;
    company: { id: number; name: string; industry: string | null; location: string | null };
  };
  matches: JobMatch[];
  history: HistoryRun[];
};
