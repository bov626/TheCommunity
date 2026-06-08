import { cn } from "@/lib/utils";
import type { AdminMemberProgress } from "@/lib/api";

const STEPS: { key: keyof AdminMemberProgress; label: string }[] = [
  { key: "has_logged_in", label: "Login" },
  { key: "tour_completed", label: "Tour" },
  { key: "has_application", label: "Applied" },
];

export function MemberProgressBubbles({
  progress,
  className,
}: {
  progress: AdminMemberProgress;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {STEPS.map((step, index) => (
        <div key={step.key} className="flex items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <div
              title={step.label}
              className={cn(
                "h-3.5 w-3.5 rounded-full border transition-colors",
                progress[step.key]
                  ? "border-primary bg-primary shadow-[0_0_0_2px_rgba(239,68,68,0.15)]"
                  : "border-white/20 bg-transparent",
              )}
            />
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {step.label}
            </span>
          </div>
          {index < STEPS.length - 1 && (
            <div
              className={cn(
                "mb-4 h-px w-5",
                progress[step.key] && progress[STEPS[index + 1].key]
                  ? "bg-primary/40"
                  : "bg-white/10",
              )}
            />
          )}
        </div>
      ))}
    </div>
  );
}
