import type { ReactNode } from "react";

type Props = {
  title: string;
  message: string;
  action?: ReactNode;
};

export function EmptyState({ title, message, action }: Props) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-900/50 px-6 py-12 text-center">
      <h2 className="text-sm font-semibold text-zinc-300">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">{message}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
