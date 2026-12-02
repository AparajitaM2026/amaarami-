/** Label + control stacked for one filter in an admin filter bar. */
export function FilterField({ label, children, className }) {
  return (
    <div className={className ?? "space-y-1"}>
      <span className="block text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted">
        {label}
      </span>
      {children}
    </div>
  );
}

export default FilterField;