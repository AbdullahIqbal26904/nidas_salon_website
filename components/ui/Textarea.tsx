import { useId } from "react";
import { cn } from "@/lib/utils/format";

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export default function Textarea({ label, error, hint, id, className, rows = 4, ...props }: TextareaProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-stone-700">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${inputId}-msg` : undefined}
        className={cn(
          "resize-y rounded-lg border bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400",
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
