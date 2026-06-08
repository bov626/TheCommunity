import { useState } from "react";
import { Lock, Zap, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ApplierStats } from "@/lib/api";
import { updateMemberDailyGoal } from "@/lib/api";
import {
  isSpeedRunUnlocked,
  STANDARD_DAILY_GOAL,
  SPEED_RUN_DAILY_GOAL,
  SPEED_RUN_UNLOCK_STREAK_DAYS,
} from "@shared/dailyGoal";
import { toast } from "sonner";

type DailyGoalModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string | undefined;
  stats: ApplierStats;
  /** Tour preview — show options without saving changes. */
  tourPreview?: boolean;
};

type GoalOptionProps = {
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  title: string;
  appsPerDay: number;
  subtitle: string;
  lockedMessage?: string;
  speedRun?: boolean;
  saving?: boolean;
  id?: string;
};

function GoalOption({
  selected,
  disabled,
  onSelect,
  title,
  appsPerDay,
  subtitle,
  lockedMessage,
  speedRun,
  saving,
  id,
}: GoalOptionProps) {
  return (
    <button
      type="button"
      id={id}
      disabled={disabled || saving}
      onClick={onSelect}
      className={cn(
        "relative flex min-h-[16rem] flex-1 flex-col items-stretch rounded-xl border px-6 pb-8 pt-5 text-center transition-all",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        selected
          ? "border-primary bg-primary/10 ring-1 ring-primary/40"
          : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]",
        disabled && "cursor-not-allowed opacity-60 hover:border-white/10 hover:bg-white/[0.03]",
      )}
    >
      <div className="flex min-h-8 w-full shrink-0 items-start justify-center px-1">
        {lockedMessage ? (
          <p className="text-xs leading-snug text-muted-foreground">
            {lockedMessage}
          </p>
        ) : selected && !disabled ? (
          <p className="text-xs font-medium text-primary">Current goal</p>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-1">
        <div className="flex h-5 items-center justify-center gap-2">
          {speedRun ? (
            <Zap className="h-5 w-5 shrink-0 fill-warning text-warning" />
          ) : (
            <span className="h-5 w-5 shrink-0" aria-hidden />
          )}
          <span
            className={cn(
              "text-sm font-semibold uppercase tracking-wide",
              speedRun ? "text-warning" : "text-muted-foreground",
            )}
          >
            {title}
          </span>
          {disabled ? (
            <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <span className="h-4 w-4 shrink-0" aria-hidden />
          )}
        </div>

        <p className="text-5xl font-bold tabular-nums leading-none text-white">
          {appsPerDay}
          <span className="ml-1 text-lg font-medium text-muted-foreground">
            /day
          </span>
        </p>
      </div>

      <p className="mt-2 shrink-0 px-1 pb-1 text-sm leading-relaxed text-muted-foreground">
        {subtitle}
      </p>

      {saving && selected ? (
        <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
      ) : null}
    </button>
  );
}

export function DailyGoalModal({
  open,
  onOpenChange,
  memberId,
  stats,
  tourPreview = false,
}: DailyGoalModalProps) {
  const [saving, setSaving] = useState(false);

  const speedRunUnlocked = isSpeedRunUnlocked(
    stats.streakDays,
    stats.dailyGoal,
  );
  const speedRunLocked = !speedRunUnlocked;

  const handleSelect = async (goal: number) => {
    if (tourPreview) return;
    if (!memberId || saving) return;
    if (goal === stats.dailyGoal) {
      onOpenChange(false);
      return;
    }
    if (goal === SPEED_RUN_DAILY_GOAL && speedRunLocked) return;

    setSaving(true);
    try {
      await updateMemberDailyGoal(memberId, goal);
      toast.success(
        goal === SPEED_RUN_DAILY_GOAL
          ? "Speed Run activated — 30 apps per day."
          : "Daily goal set to 10 apps per day.",
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update daily goal",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="tour-daily-goal-modal"
        className="sm:max-w-2xl border-white/10 bg-[#111]"
      >
        <DialogHeader>
          <DialogTitle className="text-xl text-white">Change daily goal</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch pt-2 pb-1">
          <GoalOption
            selected={stats.dailyGoal === STANDARD_DAILY_GOAL}
            onSelect={() => void handleSelect(STANDARD_DAILY_GOAL)}
            title="Standard"
            appsPerDay={STANDARD_DAILY_GOAL}
            subtitle="Reach 1,000 applications in roughly three months."
            saving={saving}
          />
          <GoalOption
            selected={stats.dailyGoal === SPEED_RUN_DAILY_GOAL}
            disabled={speedRunLocked}
            onSelect={() => void handleSelect(SPEED_RUN_DAILY_GOAL)}
            title="Speed run"
            appsPerDay={SPEED_RUN_DAILY_GOAL}
            subtitle="Reach 1,000 applications in roughly one month."
            lockedMessage={
              speedRunLocked
                ? `Reach a ${SPEED_RUN_UNLOCK_STREAK_DAYS}-day streak to unlock.`
                : undefined
            }
            speedRun
            saving={saving}
            id="tour-daily-goal-speed-run"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
