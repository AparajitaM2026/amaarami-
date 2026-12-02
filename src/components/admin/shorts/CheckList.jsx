import { Checkbox } from "@/components/ui/DsFields";
import { cn } from "@/lib/utils";

/** A short, scrollable checklist of ids — genres, tags, and the like. */
export function CheckList({ label, options = [], value = [], onChange, disabled, className }) {
  const selected = new Set(value);
  const toggle = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <span className="text-[12px] font-medium text-ink-muted">{label}</span>
      {options.length ? (
        <div className="max-h-40 overflow-y-auto rounded-field border border-line bg-surface p-2">
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {options.map((row) => (
              <Checkbox
                key={row.id}
                label={row.name}
                checked={selected.has(row.id)}
                disabled={disabled}
                onCheckedChange={() => toggle(row.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[12px] text-ink-subtle">—</p>
      )}
    </div>
  );
}

export default CheckList;