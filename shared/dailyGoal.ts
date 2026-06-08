export const STANDARD_DAILY_GOAL = 10;
export const SPEED_RUN_DAILY_GOAL = 30;
export const SPEED_RUN_UNLOCK_STREAK_DAYS = 7;

export const ALLOWED_DAILY_GOALS = [
  STANDARD_DAILY_GOAL,
  SPEED_RUN_DAILY_GOAL,
] as const;

export type DailyGoalTier = (typeof ALLOWED_DAILY_GOALS)[number];

export function isSpeedRunUnlocked(
  streakDaysAtStandardGoal: number,
  currentDailyGoal: number,
): boolean {
  if (currentDailyGoal >= SPEED_RUN_DAILY_GOAL) return true;
  return streakDaysAtStandardGoal >= SPEED_RUN_UNLOCK_STREAK_DAYS;
}
