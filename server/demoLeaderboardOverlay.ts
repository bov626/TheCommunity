import type { LeaderboardEntry } from "@shared/schema";

/** Non-member IDs — overlay only, never stored in the database. */
export const DEMO_LEADERBOARD_OSTERONE_ID =
  "00000000-0000-4000-8000-000000000010";
export const DEMO_LEADERBOARD_ICLE_ID =
  "00000000-0000-4000-8000-000000000011";

/**
 * Pay week when demo personas appear (Sun 10pm ET → next Sun 10pm ET).
 * Jun 7 2026 10pm ET → Jun 14 2026 10pm ET (the week after tonight's reset).
 */
export const DEMO_LEADERBOARD_WEEK_START = new Date("2026-06-08T02:00:00.000Z");
export const DEMO_LEADERBOARD_WEEK_END = new Date("2026-06-15T02:00:00.000Z");

/** @deprecated Use DEMO_LEADERBOARD_WEEK_END — kept for existing imports/tests. */
export const DEMO_LEADERBOARD_EXPIRES_AT = DEMO_LEADERBOARD_WEEK_END;

const DEMO_IDS = new Set([
  DEMO_LEADERBOARD_OSTERONE_ID,
  DEMO_LEADERBOARD_ICLE_ID,
]);

/** Recording personas — merged into the current-week leaderboard only. */
const DEMO_PERSONAS = [
  {
    id: DEMO_LEADERBOARD_OSTERONE_ID,
    firstName: "Test",
    lastName: "Osterone",
    applicationCount: 11,
    avgTimePerApp: "2:52",
    interviews: 0,
    denials: 0,
    offers: 0,
  },
  {
    id: DEMO_LEADERBOARD_ICLE_ID,
    firstName: "Test",
    lastName: "Icle",
    applicationCount: 6,
    avgTimePerApp: "1:47",
    interviews: 1,
    denials: 0,
    offers: 0,
  },
] as const;

/**
 * True only during the scheduled demo pay week. Last week and all-time
 * leaderboards are never modified.
 */
export function isDemoLeaderboardOverlayActive(now = new Date()): boolean {
  return now >= DEMO_LEADERBOARD_WEEK_START && now < DEMO_LEADERBOARD_WEEK_END;
}

export function getDemoLeaderboardEntries(
  currentUserId?: string,
  now = new Date(),
): LeaderboardEntry[] {
  if (!isDemoLeaderboardOverlayActive(now)) return [];

  return DEMO_PERSONAS.map((p) => ({
    rank: 0,
    applierId: p.id,
    name: `${p.firstName} ${p.lastName}`,
    applicationCount: p.applicationCount,
    interviews: p.interviews,
    denials: p.denials,
    offers: p.offers,
    avgTimePerApp: p.avgTimePerApp,
    isCurrentUser: p.id === currentUserId,
  }));
}

/** Merge demo personas into a ranked list and re-assign ranks. */
export function mergeDemoLeaderboardEntries(
  entries: LeaderboardEntry[],
  currentUserId?: string,
  now = new Date(),
): LeaderboardEntry[] {
  const demo = getDemoLeaderboardEntries(currentUserId, now);
  if (demo.length === 0) return entries;

  const real = entries.filter((e) => !DEMO_IDS.has(e.applierId));
  const combined = [...real, ...demo];

  combined.sort((a, b) => {
    if (b.applicationCount !== a.applicationCount) {
      return b.applicationCount - a.applicationCount;
    }
    if (b.interviews !== a.interviews) return b.interviews - a.interviews;
    return 0;
  });

  return combined.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }));
}
