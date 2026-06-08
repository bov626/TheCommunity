import { memberStorage, type MemberRow } from "./memberStorage";
import {
  STANDARD_DAILY_GOAL,
  SPEED_RUN_DAILY_GOAL,
  SPEED_RUN_UNLOCK_STREAK_DAYS,
  type DailyGoalTier,
} from "@shared/dailyGoal";
import { computeStreakDays } from "./streakUtils";
import type { StreakApplication } from "./streakUtils";

export const DEFAULT_DAILY_GOAL = STANDARD_DAILY_GOAL;
export {
  STANDARD_DAILY_GOAL,
  SPEED_RUN_DAILY_GOAL,
  SPEED_RUN_UNLOCK_STREAK_DAYS,
};

const LEGACY_DAILY_GOAL = 25;

export function resolveMemberDailyGoal(
  member: Pick<MemberRow, "daily_application_target"> | null | undefined,
): number {
  const raw = member?.daily_application_target;
  if (raw == null || raw === LEGACY_DAILY_GOAL) return DEFAULT_DAILY_GOAL;
  if (raw === SPEED_RUN_DAILY_GOAL) return SPEED_RUN_DAILY_GOAL;
  return raw > 0 ? raw : DEFAULT_DAILY_GOAL;
}

/** Resolve daily goal from member row; persist fix when legacy default (25) is stored. */
export async function ensureMemberDailyGoal(memberId: string): Promise<number> {
  const member = await memberStorage.getMember(memberId);
  const goal = resolveMemberDailyGoal(member);
  if (member?.daily_application_target === LEGACY_DAILY_GOAL) {
    void memberStorage
      .updateMember(memberId, { daily_application_target: DEFAULT_DAILY_GOAL })
      .catch((err) => console.error("[daily-goal-migrate]", err));
  }
  return goal;
}

export function streakAtStandardGoal(
  apps: StreakApplication[],
  now: Date = new Date(),
): number {
  return computeStreakDays(apps, STANDARD_DAILY_GOAL, now);
}

export function canSelectDailyGoal(
  target: number,
  apps: StreakApplication[],
  now: Date = new Date(),
): { ok: true } | { ok: false; reason: string } {
  if (target === STANDARD_DAILY_GOAL) return { ok: true };
  if (target === SPEED_RUN_DAILY_GOAL) {
    const streak = streakAtStandardGoal(apps, now);
    if (streak >= SPEED_RUN_UNLOCK_STREAK_DAYS) return { ok: true };
    return {
      ok: false,
      reason: `Reach a ${SPEED_RUN_UNLOCK_STREAK_DAYS}-day streak at ${STANDARD_DAILY_GOAL}/day to unlock Speed Run.`,
    };
  }
  return { ok: false, reason: "Invalid daily goal." };
}

export function isAllowedDailyGoal(value: number): value is DailyGoalTier {
  return value === STANDARD_DAILY_GOAL || value === SPEED_RUN_DAILY_GOAL;
}
