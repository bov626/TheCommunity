import { storage } from "./storage";
import {
  formatLeaderboardName,
  type MemberRow,
} from "./memberStorage";
import {
  type ApplierNotification,
  type LeaderboardEntry,
  type Application,
} from "@shared/schema";

// In-memory leaderboard cache
export let leaderboardCache: { data: any; timestamp: number } | null = null;
export const LEADERBOARD_CACHE_TTL = 2 * 60 * 1000; // 2 minutes

export function invalidateLeaderboardCache() {
  leaderboardCache = null;
}

/**
 * Get week boundaries for the Sunday 10PM ET pay cycle.
 * Week runs from Sunday 10:00 PM Eastern to next Sunday 10:00 PM Eastern.
 * Uses America/New_York timezone (auto-adjusts for EST/EDT).
 */
export function getWeekBoundaries(which: ("current" | "last") = "current"): {
  start: Date;
  end: Date;
} {
  const now = new Date();

  // Get current time in Eastern timezone
  const etNow = new Date(
    now.toLocaleString("en-US", { timeZone: "America/New_York" }),
  );
  const utcOffset = now.getTime() - etNow.getTime();

  // Find the most recent Sunday at 10PM ET
  const etDay = etNow.getDay(); // 0 = Sunday
  const etHour = etNow.getHours();

  // Calculate days since last Sunday 10PM ET
  let daysSinceCutoff: number;
  if (etDay === 0 && etHour < 22) {
    // It's Sunday but before 10PM — the cutoff hasn't happened yet today,
    // so the most recent cutoff was last Sunday
    daysSinceCutoff = 7;
  } else if (etDay === 0) {
    // It's Sunday at or after 10PM — cutoff is today
    daysSinceCutoff = 0;
  } else {
    // Monday-Saturday — cutoff was last Sunday
    daysSinceCutoff = etDay;
  }

  // Build the most recent Sunday 10PM ET as a Date in ET, then convert to UTC
  const currentWeekStartET = new Date(etNow);
  currentWeekStartET.setDate(etNow.getDate() - daysSinceCutoff);
  currentWeekStartET.setHours(22, 0, 0, 0);

  // Convert back to UTC
  const currentWeekStartUTC = new Date(
    currentWeekStartET.getTime() + utcOffset,
  );
  const currentWeekEndUTC = new Date(
    currentWeekStartUTC.getTime() + 7 * 24 * 60 * 60 * 1000,
  );

  if (which === "current") {
    return { start: currentWeekStartUTC, end: currentWeekEndUTC };
  } else {
    // Last week: shift back 7 days
    const lastWeekStart = new Date(
      currentWeekStartUTC.getTime() - 7 * 24 * 60 * 60 * 1000,
    );
    return { start: lastWeekStart, end: currentWeekStartUTC };
  }
}

/** Best timestamp for leaderboard week windows (applied → date → created). */
export function applicationEffectiveDate(app: {
  applied_at?: string | null;
  applied_date?: string | null;
  created_at?: string | null;
}): Date {
  const raw = app.applied_at || app.applied_date || app.created_at || "";
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

export function countApplicationsInRange(
  apps: Parameters<typeof applicationEffectiveDate>[0][],
  start: Date,
  end: Date,
): number {
  return apps.filter((a) => {
    const d = applicationEffectiveDate(a);
    return d >= start && d < end;
  }).length;
}

/** Day of week in Eastern (0 = Sunday, 1 = Monday, ..., 6 = Saturday). */
export function getDayOfWeekET(date: Date): number {
  const etStr = date.toLocaleString("en-US", { timeZone: "America/New_York" });
  return new Date(etStr).getDay();
}

/**
 * Return the start of the pay week (Sunday 10PM ET) that contains the given date.
 * Same boundaries as getWeekBoundaries (Sunday 10PM ET to next Sunday 10PM ET).
 */
export function getPayWeekStartForDate(date: Date): Date {
  const etDate = new Date(
    date.toLocaleString("en-US", { timeZone: "America/New_York" }),
  );
  const utcOffset = date.getTime() - etDate.getTime();
  const etDay = etDate.getDay();
  const etHour = etDate.getHours();
  let daysBack = etDay;
  if (etDay === 0 && etHour < 22) daysBack = 7;
  const weekStartET = new Date(etDate);
  weekStartET.setDate(etDate.getDate() - daysBack);
  weekStartET.setHours(22, 0, 0, 0);
  return new Date(weekStartET.getTime() + utcOffset);
}

/**
 * Engagement week number for cohort-based reporting: how many pay weeks
 * since this client's start (week 1 = first week with them).
 * Uses first_application_date (set when status → applying in admin) or
 * created_at as start; asOfWeekStart is the pay week we're reporting for.
 */
export function getEngagementWeekNumber(
  clientStartDate: Date,
  asOfWeekStart: Date,
): number {
  const startWeekStart = getPayWeekStartForDate(clientStartDate);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeks = Math.round(
    (asOfWeekStart.getTime() - startWeekStart.getTime()) / msPerWeek,
  );
  return Math.max(1, weeks + 1);
}

/**
 * Return the pay period (Sunday 10PM ET → next Sunday 10PM ET) that contains the given date.
 */
export function getPayPeriodForDate(date: Date): { start: Date; end: Date } {
  const etDate = new Date(
    date.toLocaleString("en-US", { timeZone: "America/New_York" }),
  );
  const utcOffset = date.getTime() - etDate.getTime();
  const etDay = etDate.getDay();
  const etHour = etDate.getHours();
  let daysSinceCutoff: number;
  if (etDay === 0 && etHour < 22) {
    daysSinceCutoff = 7;
  } else if (etDay === 0) {
    daysSinceCutoff = 0;
  } else {
    daysSinceCutoff = etDay;
  }
  const periodStartET = new Date(etDate);
  periodStartET.setDate(etDate.getDate() - daysSinceCutoff);
  periodStartET.setHours(22, 0, 0, 0);
  const periodStartUTC = new Date(periodStartET.getTime() + utcOffset);
  const periodEndUTC = new Date(
    periodStartUTC.getTime() + 7 * 24 * 60 * 60 * 1000,
  );
  return { start: periodStartUTC, end: periodEndUTC };
}

// Helper to build leaderboard entries for a given week boundary
export function buildLeaderboardEntries(
  {
    start, end,
    currentUserId,
    activeAppliers,
    allApplications,
  }: {
    start: Date,
    end: Date,
    currentUserId?: string,
    activeAppliers: Awaited<ReturnType<typeof storage.getAppliers>>,
    allApplications: Pick<
      Application,
      | "id"
      | "applier_id"
      | "applied_at"
      | "applied_date"
      | "created_at"
      | "status"
      | "status_updated_at"
      | "qa_status"
      | "duration_seconds"
    >[],
  },
): LeaderboardEntry[] {
  // Build stats per applier
  const applierStats = activeAppliers.map((applier) => {
    const allApplierApps = allApplications.filter(
      (a) => a.applier_id === applier.id,
    );
    const applierApps = allApplierApps.filter((a) => {
      const appDate = applicationEffectiveDate(a);
      return appDate >= start && appDate < end;
    });
    const statusTaggedThisWeek = allApplierApps.filter((a) => {
      if (!a.status_updated_at) return false;
      const tagged = new Date(a.status_updated_at);
      return tagged >= start && tagged < end;
    });

    const interviews = statusTaggedThisWeek.filter(
      (a) => a.status?.toLowerCase() === "interview",
    ).length;

    const denials = statusTaggedThisWeek.filter(
      (a) =>
        a.qa_status === "Rejected" ||
        a.status?.toLowerCase() === "denied" ||
        a.status?.toLowerCase() === "rejected",
    ).length;

    const offers = statusTaggedThisWeek.filter(
      (a) =>
        a.status?.toLowerCase() === "offer" ||
        a.status?.toLowerCase() === "offered",
    ).length;

    const totalDuration = applierApps.reduce(
      (sum, a) => sum + (a.duration_seconds || 0),
      0,
    );
    const avgSeconds =
      applierApps.length > 0
        ? Math.round(totalDuration / applierApps.length)
        : 0;
    const avgMins = Math.floor(avgSeconds / 60);
    const avgSecs = avgSeconds % 60;
    const avgTimePerApp =
      applierApps.length > 0
        ? `${avgMins}:${avgSecs.toString().padStart(2, "0")}`
        : "-";

    // Find earliest application timestamp for tiebreaker
    const earliestApp = applierApps.reduce<Date | null>((earliest, a) => {
      const d = applicationEffectiveDate(a);
      if (!earliest || d < earliest) return d;
      return earliest;
    }, null);

    return {
      applierId: applier.id,
      name: `${applier.first_name} ${applier.last_name}`.trim(),
      applicationCount: applierApps.length,
      interviews,
      denials,
      offers,
      avgTimePerApp,
      earliestApp,
      isCurrentUser: applier.id === currentUserId,
    };
  });

  // Filter out appliers with 0 applications (keep current user always)
  const ranked = applierStats.filter(
    (s) => s.applicationCount > 0 || s.isCurrentUser,
  );

  // Sort: app count desc, interviews desc, earliest first submission asc
  ranked.sort((a, b) => {
    if (b.applicationCount !== a.applicationCount)
      return b.applicationCount - a.applicationCount;
    if (b.interviews !== a.interviews) return b.interviews - a.interviews;
    // Earlier first submission wins
    if (a.earliestApp && b.earliestApp)
      return a.earliestApp.getTime() - b.earliestApp.getTime();
    return 0;
  });

  // Assign ranks
  return ranked.map((entry, index) => ({
    rank: index + 1,
    applierId: entry.applierId,
    name: entry.name,
    applicationCount: entry.applicationCount,
    interviews: entry.interviews,
    denials: entry.denials,
    offers: entry.offers,
    avgTimePerApp: entry.avgTimePerApp,
    isCurrentUser: entry.isCurrentUser,
  }));
}

/** Community hub: leaderboard by members (first + last name). */
export function buildMemberLeaderboardEntries({
  start,
  end,
  currentUserId,
  members,
  allApplications,
}: {
  start: Date;
  end: Date;
  currentUserId?: string;
  members: MemberRow[];
  allApplications: Pick<
    Application,
    | "id"
    | "applier_id"
    | "applied_at"
    | "applied_date"
    | "created_at"
    | "status"
    | "status_updated_at"
    | "qa_status"
    | "duration_seconds"
  >[];
}): LeaderboardEntry[] {
  const memberStats = members.map((member) => {
    const allMemberApps = allApplications.filter(
      (a) => a.applier_id === member.id,
    );
    const memberApps = allMemberApps.filter((a) => {
      const appDate = applicationEffectiveDate(a);
      return appDate >= start && appDate < end;
    });
    const statusTaggedThisWeek = allMemberApps.filter((a) => {
      if (!a.status_updated_at) return false;
      const tagged = new Date(a.status_updated_at);
      return tagged >= start && tagged < end;
    });

    const interviews = statusTaggedThisWeek.filter(
      (a) => a.status?.toLowerCase() === "interview",
    ).length;
    const denials = statusTaggedThisWeek.filter(
      (a) =>
        a.qa_status === "Rejected" ||
        a.status?.toLowerCase() === "denied" ||
        a.status?.toLowerCase() === "rejected",
    ).length;
    const offers = statusTaggedThisWeek.filter(
      (a) =>
        a.status?.toLowerCase() === "offer" ||
        a.status?.toLowerCase() === "offered",
    ).length;

    const totalDuration = memberApps.reduce(
      (sum, a) => sum + (a.duration_seconds || 0),
      0,
    );
    const avgSeconds =
      memberApps.length > 0
        ? Math.round(totalDuration / memberApps.length)
        : 0;
    const avgMins = Math.floor(avgSeconds / 60);
    const avgSecs = avgSeconds % 60;
    const avgTimePerApp =
      memberApps.length > 0
        ? `${avgMins}:${avgSecs.toString().padStart(2, "0")}`
        : "-";

    const earliestApp = memberApps.reduce<Date | null>((earliest, a) => {
      const d = applicationEffectiveDate(a);
      if (!earliest || d < earliest) return d;
      return earliest;
    }, null);

    return {
      applierId: member.id,
      name: formatLeaderboardName(member.first_name, member.last_name),
      applicationCount: memberApps.length,
      interviews,
      denials,
      offers,
      avgTimePerApp,
      earliestApp,
      isCurrentUser: member.id === currentUserId,
    };
  });

  const ranked = memberStats.filter(
    (s) => s.applicationCount > 0 || s.isCurrentUser,
  );

  ranked.sort((a, b) => {
    if (b.applicationCount !== a.applicationCount)
      return b.applicationCount - a.applicationCount;
    if (b.interviews !== a.interviews) return b.interviews - a.interviews;
    if (a.earliestApp && b.earliestApp)
      return a.earliestApp.getTime() - b.earliestApp.getTime();
    return 0;
  });

  return ranked.map((entry, index) => ({
    rank: index + 1,
    applierId: entry.applierId,
    name: entry.name,
    applicationCount: entry.applicationCount,
    interviews: entry.interviews,
    denials: entry.denials,
    offers: entry.offers,
    avgTimePerApp: entry.avgTimePerApp,
    isCurrentUser: entry.isCurrentUser,
  }));
}

export type LeaderboardUpdate = {
  start: Date;
  end: Date;
  entries: LeaderboardEntry[];
  foundNotifications: ApplierNotification[];
  createdNotifications: ApplierNotification[];
};

export async function updateLeaderboardWeek(
  { applier_id }: {
  applier_id: string
}): Promise<LeaderboardUpdate> {
  invalidateLeaderboardCache();

  const foundNotifications: ApplierNotification[] = []
  const createdNotifications: ApplierNotification[] = []

  const currentBounds = getWeekBoundaries("current")

  const [
    appliers,
    applications,
  ] = await Promise.all([
    storage.getAppliers(),
    storage.getApplications(),
  ])

  const entries = buildLeaderboardEntries({
    start: currentBounds.start,
    end: currentBounds.end,
    currentUserId: applier_id,
    activeAppliers: appliers.filter(
      (a) => a.is_active && a.name !== "W.W.",
    ),
    allApplications: applications,
  });

  const top3 = entries.slice(0, 3);
  const [FIRST_PLACE, SECOND_PLACE, THIRD_PLACE] = top3

  // Check if the applier who just submitted is now in top 3
  const submitterEntry = top3.find((e) => e.applierId === applier_id);
  if (submitterEntry) {
    // Check for recent notification to debounce (30 min)
    const recent = await storage.getRecentNotification(
      applier_id,
      "rank_gained",
      30,
    );
    if(recent) foundNotifications.push(recent)

    if (!recent && submitterEntry.rank === 1) {
      createdNotifications.push(await storage.createNotification(
        applier_id,
        "rank_gained",
        `You've claimed the #1 spot with ${submitterEntry.applicationCount} apps this week!`,
      ));
    }
  }

  // Check if anyone was displaced from top 3
  // We compare against previous top 3 (before this application)
  // Simple heuristic: if someone in top 3 isn't the submitter,
  // and someone just below might have been pushed down, notify them
  // "Notify people not in top 3 whose applicationCount is within 1 of 3rd place."
  // This loop will usually return 0-1 valid 
  for (const entry of entries) {
    const isSubmitter = entry.applierId === applier_id
    const inTop3 = entry.rank <= 3
    const nextUp = THIRD_PLACE && entry.applicationCount >= THIRD_PLACE.applicationCount - 1

    if (isSubmitter) continue; // skip submitter
    if (!inTop3  && nextUp) { // all appliers within 1 of 3rd place:
      const recent = await storage.getRecentNotification(
        entry.applierId,
        "rank_change",
        30,
      );
      if(recent) foundNotifications.push(recent)

      if (!recent) {
        const gap =
          (FIRST_PLACE?.applicationCount || 0) - entry.applicationCount;
        createdNotifications.push(await storage.createNotification(
          entry.applierId,
          "rank_change",
          `You've dropped to #${entry.rank}. ${FIRST_PLACE?.name || "Someone"} leads with ${FIRST_PLACE?.applicationCount || 0} apps. You need ${gap + 1} more to reclaim the top spot!`,
        ));
      }
    }
  }

  return {
    start: currentBounds.start,
    end: currentBounds.end,
    entries,
    foundNotifications,
    createdNotifications,
  }
}
