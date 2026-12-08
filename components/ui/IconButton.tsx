import { cn } from "@/lib/utils/format";

type Tone = "neutral" | "success" | "danger";

interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Accessible name; also shown as a tooltip. */
  label: string;
  icon: React.ReactNode;
  tone?: Tone;
}

const tones: Record<Tone, string> = {
  neutral:
    "border-stone-200 bg-white text-stone-600 hover:border-stone-900 hover:bg-stone-900 hover:text-white focus-visible:outline-stone-900",
  success:
    "border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-600 hover:text-white focus-visible:outline-emerald-600",
  danger:
    "border-red-200 bg-red-50/60 text-red-600 hover:border-red-600 hover:bg-red-600 hover:text-white focus-visible:outline-red-600",
};

/** Square icon-only button for compact row actions. */
export default function IconButton({ label, icon, tone = "neutral", className, type = "button", ...props }: IconButtonProps) {
  return (
    <span className="group/tip relative inline-flex">
      <button
        type={type}
        aria-label={label}
        className={cn(
          "inline-flex size-8 items-center justify-center rounded-lg border shadow-xs transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          tones[tone],
          className,
        )}
        {...props}
      >
        {icon}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 rounded-md bg-stone-900 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover/tip:opacity-100 group-has-focus-visible/tip:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}
