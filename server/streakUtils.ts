/** Application fields used to bucket apps by local calendar day. */
export type StreakApplication = {
  applied_at?: string | null;
  applied_date?: string | null;
  created_at?: string | null;
};

function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseAppDate(app: StreakApplication): Date | null {
  const raw = app.applied_at || app.applied_date || app.created_at;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Consecutive calendar days (local time) where application count >= dailyGoal.
 * If today has not hit the goal yet, today does not break the streak — count starts from yesterday.
 * If today already hit the goal, today is included and we walk backward.
 */
export function computeStreakDays(
  apps: StreakApplication[],
  dailyGoal: number,
  now: Date = new Date(),
): number {
  if (dailyGoal <= 0) return 0;

  const counts = new Map<string, number>();
  for (const app of apps) {
    const d = parseAppDate(app);
    if (!d) continue;
    const key = localDateKey(d);
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = localDateKey(today);
  const todayMet = (counts.get(todayKey) || 0) >= dailyGoal;

  const cursor = new Date(today);
  if (!todayMet) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  for (;;) {
    const key = localDateKey(cursor);
    if ((counts.get(key) || 0) >= dailyGoal) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}
