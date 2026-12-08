import { useId } from "react";
import { cn } from "@/lib/utils/format";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export default function Input({ label, error, hint, id, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-stone-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${inputId}-msg` : undefined}
        className={cn(
          "h-10 rounded-lg border bg-white px-3 text-sm text-stone-900 placeholder:text-stone-400",
          "focus:outline-none focus:ring-2 focus:ring-stone-900/15",
          error ? "border-red-500 focus:border-red-500" : "border-stone-300 focus:border-stone-500",
          className,
        )}
        {...props}
      />
      {(error || hint) && (
        <p id={`${inputId}-msg`} className={cn("text-xs", error ? "text-red-600" : "text-stone-500")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
