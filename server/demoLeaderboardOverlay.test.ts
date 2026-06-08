// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  DEMO_LEADERBOARD_WEEK_END,
  DEMO_LEADERBOARD_WEEK_START,
  getDemoLeaderboardEntries,
  mergeDemoLeaderboardEntries,
  isDemoLeaderboardOverlayActive,
} from "./demoLeaderboardOverlay";

describe("demoLeaderboardOverlay", () => {
  it("is inactive before the scheduled demo pay week", () => {
    const beforeWeek = new Date("2026-06-07T20:00:00.000Z");
    expect(isDemoLeaderboardOverlayActive(beforeWeek)).toBe(false);
    expect(getDemoLeaderboardEntries(undefined, beforeWeek)).toEqual([]);
  });

  it("includes Test Osterone and Test Icle during the demo pay week", () => {
    const midWeek = new Date("2026-06-10T20:00:00.000Z");
    expect(isDemoLeaderboardOverlayActive(midWeek)).toBe(true);

    const demo = getDemoLeaderboardEntries(undefined, midWeek);
    expect(demo).toHaveLength(2);
    expect(demo[0].name).toBe("Test Osterone");
    expect(demo[0].applicationCount).toBe(11);
    expect(demo[0].avgTimePerApp).toBe("2:52");
    expect(demo[1].name).toBe("Test Icle");
    expect(demo[1].applicationCount).toBe(6);
    expect(demo[1].avgTimePerApp).toBe("1:47");
    expect(demo[1].interviews).toBe(1);
  });

  it("is inactive after the demo pay week ends", () => {
    expect(isDemoLeaderboardOverlayActive(DEMO_LEADERBOARD_WEEK_END)).toBe(
      false,
    );
    expect(
      getDemoLeaderboardEntries(undefined, DEMO_LEADERBOARD_WEEK_END),
    ).toEqual([]);
  });

  it("re-ranks merged entries with demo personas above lower real counts", () => {
    const merged = mergeDemoLeaderboardEntries(
      [
        {
          rank: 1,
          applierId: "real-1",
          name: "Derek M.",
          applicationCount: 3,
          interviews: 0,
          denials: 0,
          offers: 0,
          avgTimePerApp: "5:00",
          isCurrentUser: true,
        },
      ],
      "real-1",
      new Date("2026-06-10T20:00:00.000Z"),
    );

    expect(merged[0].name).toBe("Test Osterone");
    expect(merged[0].applicationCount).toBe(11);
    expect(merged[1].name).toBe("Test Icle");
    expect(merged[2].name).toBe("Derek M.");
    expect(merged[2].isCurrentUser).toBe(true);
    expect(merged.map((e) => e.rank)).toEqual([1, 2, 3]);
  });

  it("targets the pay week starting Sun Jun 7 2026 10pm ET", () => {
    expect(DEMO_LEADERBOARD_WEEK_START.toISOString()).toBe(
      "2026-06-08T02:00:00.000Z",
    );
    expect(DEMO_LEADERBOARD_WEEK_END.toISOString()).toBe(
      "2026-06-15T02:00:00.000Z",
    );
  });
});
