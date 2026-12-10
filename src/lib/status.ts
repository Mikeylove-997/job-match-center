export type JobStatusValue = "SAVED" | "READY_TO_APPLY" | "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED";

export const JOB_STATUS_OPTIONS: { value: JobStatusValue; label: string }[] = [
  { value: "SAVED", label: "Saved" },
  { value: "READY_TO_APPLY", label: "Ready to apply" },
  { value: "APPLIED", label: "Applied" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFER", label: "Offer" },
  { value: "REJECTED", label: "Rejected" },
];

export const JOB_STATUS_VALUES = JOB_STATUS_OPTIONS.map((o) => o.value);

export function jobStatusLabel(status: string): string {
  return JOB_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

export function jobStatusTone(status: string): string {
  switch (status) {
    case "READY_TO_APPLY":
      return "border-blue-900 bg-blue-950/60 text-blue-300";
    case "APPLIED":
      return "border-violet-900 bg-violet-950/60 text-violet-300";
    case "INTERVIEW":
      return "border-amber-900 bg-amber-950/60 text-amber-300";
    case "OFFER":
      return "border-green-900 bg-green-950/60 text-green-300";
    case "REJECTED":
      return "border-red-900 bg-red-950/60 text-red-300";
    default:
      return "border-zinc-700 bg-zinc-800 text-zinc-400";
  }
}
