import { useId } from "react";
import {
  Select as RadixSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox as RadixCheckbox } from "@/components/ui/checkbox";
import { Switch as RadixSwitch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const FIELD =
  "w-full rounded-field border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 hover:border-white/20 focus-visible:border-brand disabled:cursor-not-allowed disabled:opacity-50";

export function Input({ className, type = "text", ...props }) {
  return <input type={type} className={cn(FIELD, "h-11", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }) {
  return (
    <textarea rows={rows} className={cn(FIELD, "min-h-[112px] py-3 leading-relaxed", className)} {...props} />
  );
}

/**
 * Select with an options list: [{ value, label }].
 * An option whose value is "" (the "all" choice) is given an internal sentinel,
 * because Radix rejects an empty item value — that is why those lists opened blank.
 */
const EMPTY_OPTION = "__empty__";

export function Select({
  value,
  onValueChange,
  options = [],
  placeholder,
  id,
  disabled,
  className,
  contentClassName,
  ariaLabel,
}) {
  const items = options.map((option) => ({
    ...option,
    value: option.value === "" ? EMPTY_OPTION : option.value,
  }));
  // An "" value is the sentinel only when a list really has an empty option;
  // otherwise the trigger stays empty so its placeholder is visible.
  const hasEmptyOption = options.some((option) => option.value === "");
  const selectValue = value === "" ? (hasEmptyOption ? EMPTY_OPTION : undefined) : value;
  const handleChange = (next) => onValueChange(next === EMPTY_OPTION ? "" : next);

  return (
    <RadixSelect value={selectValue} onValueChange={handleChange} disabled={disabled}>
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          "h-11 w-full rounded-field border-line bg-surface px-3.5 text-sm text-ink transition-colors duration-150 hover:border-white/20",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={cn("border-line bg-surface-elevated text-ink", contentClassName)}>
        {items.map((option) => (
          <SelectItem key={option.value} value={option.value} className="text-sm">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </RadixSelect>
  );
}

export function Checkbox({ label, id, className, ...props }) {
  const generated = useId();
  const fieldId = id || generated;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <RadixCheckbox
        id={fieldId}
        className="h-[18px] w-[18px] rounded-sm border-line data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-brand-on"
        {...props}
      />
      {label ? (
        <label htmlFor={fieldId} className="cursor-pointer select-none text-sm text-ink">
          {label}
        </label>
      ) : null}
    </div>
  );
}

export function Switch({ label, id, className, ...props }) {
  const generated = useId();
  const fieldId = id || generated;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <RadixSwitch
        id={fieldId}
        className="data-[state=checked]:bg-brand data-[state=unchecked]:bg-white/15"
        {...props}
      />
      {label ? (
        <label htmlFor={fieldId} className="cursor-pointer select-none text-sm text-ink">
          {label}
        </label>
      ) : null}
    </div>
  );
}