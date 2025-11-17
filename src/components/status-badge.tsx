import { twMerge } from "tailwind-merge";

const colorMap: Record<string, string> = {
  PIPELINE: "bg-white/30 text-white",
  IN_PROGRESS: "bg-amber-300/40 text-white",
  COMPLETE: "bg-emerald-300/40 text-white",
};

export function StatusBadge({ label }: { label: string }) {
  return (
    <span
      className={twMerge(
        "inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide",
        colorMap[label] ?? "bg-slate-700/50 text-slate-200",
      )}
    >
      {label.replace("_", " ")}
    </span>
  );
}
