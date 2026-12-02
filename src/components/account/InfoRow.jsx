import { cn } from "@/lib/utils";

/** One label/value line in the account overview's definition list. */
export function InfoRow({ label, value, className }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 border-b border-line py-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className="text-sm text-ink">{value || "—"}</dd>
    </div>
  );
}

export default InfoRow;