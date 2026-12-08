import { useId } from "react";
import { cn } from "@/lib/utils/format";

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
  /** Adds a first option with an empty value, e.g. "All statuses". */
  placeholder?: string;
}

export default function Select({ label, error, options, placeholder, id, className, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-sm font-medium text-stone-700">
          {label}
        </label>
      )}
      <select
        id={selectId}
        aria-invalid={!!error}
        className={cn(
          "h-10 rounded-lg border bg-white px-3 pr-8 text-sm text-stone-900",
          "focus:outline-none focus:ring-2 focus:ring-stone-900/15",
          error ? "border-red-500" : "border-stone-300 focus:border-stone-500",
          className,
        )}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
