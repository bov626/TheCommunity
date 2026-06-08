import confetti from "canvas-confetti";

export type SubmitCelebrationKind = "none" | "first" | "milestone" | "goal";

/** Pick celebration tier from counts before/after this submit. */
export function getSubmitCelebrationKind(
  previousDailyApps: number,
  newDailyApps: number,
  dailyGoal: number,
  previousTotalApps: number,
): SubmitCelebrationKind {
  if (previousTotalApps === 0) return "first";
  const justHitGoal =
    dailyGoal > 0 &&
    previousDailyApps < dailyGoal &&
    newDailyApps >= dailyGoal;
  if (justHitGoal) return "goal";
  if (newDailyApps > 0 && newDailyApps % 10 === 0) return "milestone";
  return "none";
}

function burst(particleCount: number, spread = 70) {
  confetti({
    particleCount,
    spread,
    origin: { y: 0.7 },
    colors: ["#ef4444", "#fbbf24", "#22c55e", "#ffffff"],
  });
}

/** First application ever — one quick burst. */
export function celebrateFirstApplication() {
  burst(70, 75);
}

/** Every 10th application today — two small bursts. */
export function celebrateMilestone() {
  burst(55, 80);
  window.setTimeout(() => burst(35, 90), 250);
}

/** Daily goal reached — slightly bigger, still a single moment. */
export function celebrateDailyGoal() {
  burst(90, 85);
  window.setTimeout(() => burst(45, 100), 300);
}

export function runSubmitCelebration(kind: SubmitCelebrationKind) {
  if (kind === "first") celebrateFirstApplication();
  else if (kind === "milestone") celebrateMilestone();
  else if (kind === "goal") celebrateDailyGoal();
}

/** Questionnaire submitted — celebratory burst on return to dashboard. */
export function celebrateQuestionnaireComplete() {
  burst(120, 90);
  window.setTimeout(() => burst(60, 100), 200);
}
