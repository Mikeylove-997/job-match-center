import type { ChecklistItemJson } from "@/components/jobs/types";

const statusMeta: Record<ChecklistItemJson["status"], { label: string; dot: string; text: string }> = {
  MET: { label: "Met", dot: "bg-green-400", text: "text-green-300" },
  PARTIAL: { label: "Partial", dot: "bg-amber-400", text: "text-amber-300" },
  MISSING: { label: "Missing", dot: "bg-red-400", text: "text-red-300" },
};

export function ChecklistTable({ checklist }: { checklist: ChecklistItemJson[] }) {
  if (checklist.length === 0) {
    return <p className="text-sm text-zinc-500">No requirements were extracted for this run.</p>;
  }
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-500">
          <th className="py-2 pr-3 font-medium">Requirement</th>
          <th className="py-2 pr-3 font-medium">Weight</th>
          <th className="py-2 pr-3 font-medium">Status</th>
          <th className="py-2 font-medium">Evidence from resume</th>
        </tr>
      </thead>
      <tbody>
        {checklist.map((item, i) => (
          <tr key={`${item.requirement}-${i}`} className="border-b border-zinc-800/60 align-top">
            <td className="py-2 pr-3 text-zinc-200">{item.requirement}</td>
            <td className="py-2 pr-3">
              <span
                className={`rounded border px-1.5 py-0.5 text-[11px] ${
                  item.importance === "MUST_HAVE"
                    ? "border-zinc-600 bg-zinc-800 text-zinc-200"
                    : "border-zinc-800 text-zinc-400"
                }`}
              >
                {item.importance === "MUST_HAVE" ? "Must-have" : "Nice-to-have"}
              </span>
            </td>
            <td className={`py-2 pr-3 ${statusMeta[item.status].text}`}>
              <span className="inline-flex items-center gap-1.5">
                <span className={`inline-block h-1.5 w-1.5 rounded-full ${statusMeta[item.status].dot}`} />
                {statusMeta[item.status].label}
              </span>
            </td>
            <td className="py-2 text-zinc-400">{item.evidence || "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
