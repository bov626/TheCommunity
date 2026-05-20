import type { Express } from "express";
import {
  requireMember,
  assertOwnResource,
  type MemberRequest,
} from "./memberAuth";
import {
  memberStorage,
  formatLeaderboardName,
} from "./memberStorage";
import {
  getWeekBoundaries,
  buildMemberLeaderboardEntries,
} from "./leaderboard";
import { generatePrepDocForApplication } from "./prepDoc";
import { schedulePrepDocGeneration } from "./prepDoc";

const DAILY_GOAL = 25;

export function registerMemberRoutes(app: Express) {
  // Current member profile
  app.get("/api/me", requireMember, (req: MemberRequest, res) => {
    res.json(req.member);
  });

  app.get(
    "/api/members/:id",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const member = await memberStorage.getMember(req.params.id);
      if (!member) return res.status(404).json({ error: "Not found" });
      res.json(member);
    },
  );

  app.get(
    "/api/members/:id/documents",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const docs = await memberStorage.getMemberDocuments(req.params.id);
      res.json(docs);
    },
  );

  // Alias for existing client pages
  app.get(
    "/api/clients/:id",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const member = await memberStorage.getMember(req.params.id);
      if (!member) return res.status(404).json({ error: "Not found" });
      res.json(member);
    },
  );

  app.get(
    "/api/client-documents/:clientId",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.clientId)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const docs = await memberStorage.getMemberDocuments(req.params.clientId);
      res.json(docs);
    },
  );

  app.get(
    "/api/clients/:id/documents",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const docs = await memberStorage.getMemberDocuments(req.params.id);
      res.json(docs);
    },
  );

  // Dashboard stats (no pay, no queue)
  app.get(
    "/api/member-stats/:memberId",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.memberId)) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const now = new Date();
      const startOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      );
      const endOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      const { start: weekStart, end: weekEnd } = getWeekBoundaries("current");

      const memberApps = await memberStorage.getApplicationsSummary({
        memberId: req.params.memberId,
      });

      const todayApps = memberApps.filter((app) => {
        const appDate = new Date(
          app.applied_at || app.applied_date || app.created_at || "",
        );
        return appDate >= startOfDay && appDate < endOfDay;
      });

      const weekApps = memberApps.filter((app) => {
        const appDate = new Date(
          app.applied_at || app.applied_date || app.created_at || "",
        );
        return appDate >= weekStart && appDate < weekEnd;
      });

      const totalSeconds = todayApps.reduce(
        (sum, app) => sum + (app.duration_seconds || 0),
        0,
      );
      const hours = Math.floor(totalSeconds / 3600);
      const mins = Math.floor((totalSeconds % 3600) / 60);
      const timeWorked = `${hours}:${mins.toString().padStart(2, "0")}`;

      const avgSeconds =
        todayApps.length > 0
          ? Math.round(totalSeconds / todayApps.length)
          : 0;
      const avgMins = Math.floor(avgSeconds / 60);
      const avgSecs = avgSeconds % 60;
      const avgTimePerApp =
        todayApps.length > 0
          ? `${avgMins}:${avgSecs.toString().padStart(2, "0")}`
          : "-";

      const remaining = Math.max(0, DAILY_GOAL - todayApps.length);
      let projectedFinish = "-";
      if (remaining > 0 && avgSeconds > 0) {
        const remainingSeconds = remaining * avgSeconds;
        const finishHours = Math.floor(remainingSeconds / 3600);
        const finishMins = Math.floor((remainingSeconds % 3600) / 60);
        projectedFinish =
          finishHours > 0
            ? `${finishHours}h ${finishMins}m`
            : `${finishMins}m`;
      } else if (remaining === 0) {
        projectedFinish = "Done!";
      }

      const interviewApps = memberApps.filter(
        (a) => a.status?.toLowerCase() === "interview",
      );
      const interviewRate =
        memberApps.length > 0
          ? Math.round((interviewApps.length / memberApps.length) * 100)
          : 0;

      res.json({
        dailyApps: todayApps.length,
        dailyGoal: DAILY_GOAL,
        timeWorked,
        avgTimePerApp,
        projectedFinish,
        weeklyApps: weekApps.length,
        interviewRate,
        totalApps: memberApps.length,
      });
    },
  );

  // Back-compat alias for dashboard
  app.get(
    "/api/applier-stats/:id",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const now = new Date();
      const startOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      );
      const endOfDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      const { start: weekStart, end: weekEnd } = getWeekBoundaries("current");
      const memberApps = await memberStorage.getApplicationsSummary({
        memberId: req.params.id,
      });
      const todayApps = memberApps.filter((app) => {
        const d = new Date(
          app.applied_at || app.applied_date || app.created_at || "",
        );
        return d >= startOfDay && d < endOfDay;
      });
      const weekApps = memberApps.filter((app) => {
        const d = new Date(
          app.applied_at || app.applied_date || app.created_at || "",
        );
        return d >= weekStart && d < weekEnd;
      });
      const totalSeconds = todayApps.reduce(
        (s, a) => s + (a.duration_seconds || 0),
        0,
      );
      const avgSeconds =
        todayApps.length > 0
          ? Math.round(totalSeconds / todayApps.length)
          : 0;
      res.json({
        dailyApps: todayApps.length,
        dailyGoal: DAILY_GOAL,
        timeWorked: `${Math.floor(totalSeconds / 3600)}:${String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0")}`,
        avgTimePerApp:
          todayApps.length > 0
            ? `${Math.floor(avgSeconds / 60)}:${String(avgSeconds % 60).padStart(2, "0")}`
            : "-",
        projectedFinish:
          todayApps.length >= DAILY_GOAL
            ? "Done!"
            : avgSeconds > 0
              ? `${Math.ceil(((DAILY_GOAL - todayApps.length) * avgSeconds) / 60)}m`
              : "-",
        weeklyApps: weekApps.length,
        weeklyEarnings: 0,
        dailyEarnings: 0,
        estimatedBasePay: 0,
        interviewRate:
          memberApps.length > 0
            ? Math.round(
                (memberApps.filter((a) => a.status?.toLowerCase() === "interview")
                  .length /
                  memberApps.length) *
                  100,
              )
            : 0,
        jobsWaiting: 0,
        totalApps: memberApps.length,
      });
    },
  );

  // Applications
  app.get("/api/applications", requireMember, async (req: MemberRequest, res) => {
    try {
      const clientId = req.query.client_id as string | undefined;
      if (!clientId || !assertOwnResource(req, clientId)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const page = parseInt((req.query.page as string) || "1", 10);
      const limit = parseInt((req.query.limit as string) || "50", 10);
      const search = req.query.search as string | undefined;
      const result = await memberStorage.getApplicationsByMember(clientId, {
        page,
        limit,
        search,
      });
      res.json({
        data: result.data,
        total: result.total,
        interviews: result.interviews,
        offers: result.offers,
        page,
        limit,
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to fetch applications" });
    }
  });

  app.post(
    "/api/applications/manual-linkedin",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const memberId = req.memberId!;
        const {
          job_title,
          company_name,
          job_url,
          duration_seconds,
          job_description,
          client_gpt_answers,
        } = req.body;

        if (!job_url || !job_title || !company_name) {
          return res.status(400).json({
            error: "job_url, job_title, and company_name are required",
          });
        }

        const application = await memberStorage.createApplication({
          member_id: memberId,
          job_title,
          company_name,
          job_url,
          duration_seconds: duration_seconds || 0,
          job_description: job_description || null,
          client_gpt_answers: client_gpt_answers || null,
          feed_job_id: -1,
          feed_source: "manual",
          source: "LinkedIn",
        });

        res.status(201).json(application);
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to create application" });
      }
    },
  );

  app.patch(
    "/api/applications/:id",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const currentApp = await memberStorage.getApplication(req.params.id);
        if (!currentApp || !assertOwnResource(req, currentApp.client_id)) {
          return res.status(404).json({ error: "Application not found" });
        }

        const updates = { ...req.body };
        delete updates.mark_prep_reviewed;

        if (updates.status && updates.status !== currentApp.status) {
          updates.status_updated_at = new Date().toISOString();
        }

        // Self-serve: saving prep doc marks it reviewed immediately
        if (updates.prep_doc) {
          updates.prep_doc_reviewed_at = new Date().toISOString();
        }

        const updated = await memberStorage.updateApplication(
          req.params.id,
          updates,
        );

        if (
          updates.status?.toLowerCase() === "interview" &&
          currentApp.status?.toLowerCase() !== "interview"
        ) {
          const existing = await memberStorage.getInterviewByApplicationId(
            req.params.id,
          );
          if (!existing) {
            await memberStorage.createInterview({
              application_id: req.params.id,
              member_id: currentApp.client_id,
              company_name: currentApp.company_name,
              job_title: currentApp.job_title,
            });
          }
          schedulePrepDocGeneration(req.params.id);
        }

        res.json(updated);
      } catch (e) {
        console.error(e);
        res.status(400).json({ error: "Failed to update application" });
      }
    },
  );

  app.post(
    "/api/applications/:id/generate-prep",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const app = await memberStorage.getApplication(req.params.id);
        if (!app || !assertOwnResource(req, app.client_id)) {
          return res.status(404).json({ error: "Application not found" });
        }
        const { jd_text } = req.body;
        const result = await generatePrepDocForApplication(
          req.params.id,
          jd_text,
        );
        if (!result.ok) {
          return res.status(500).json({ error: result.error });
        }
        // Self-serve: auto-mark reviewed so member can view immediately
        await memberStorage.updateApplication(req.params.id, {
          prep_doc_reviewed_at: new Date().toISOString(),
        });
        res.json({ success: true, prep_doc: result.prep_doc });
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to generate prep doc" });
      }
    },
  );

  // Leaderboard (community-wide, anonymized names)
  app.get("/api/leaderboard", requireMember, async (req: MemberRequest, res) => {
    try {
      const memberId = (req.query.applier_id as string) || req.memberId;
      const scope = req.query.scope as string | undefined;
      const lastBounds = getWeekBoundaries("last");
      const currentBounds = getWeekBoundaries("current");
      const summaryOpts =
        scope === "week"
          ? { since: lastBounds.start.toISOString() }
          : undefined;

      const [members, allApplications] = await Promise.all([
        memberStorage.getMembers(),
        memberStorage.getApplicationsSummary(summaryOpts),
      ]);

      const currentEntries = buildMemberLeaderboardEntries({
        start: currentBounds.start,
        end: currentBounds.end,
        currentUserId: memberId,
        members,
        allApplications,
      });

      const lastEntries = buildMemberLeaderboardEntries({
        start: lastBounds.start,
        end: lastBounds.end,
        currentUserId: memberId,
        members,
        allApplications,
      });

      const allTimeStart = new Date("2020-01-01T00:00:00Z");
      const allTimeEnd = new Date();
      const allTimeEntries =
        scope === "week"
          ? []
          : buildMemberLeaderboardEntries({
              start: allTimeStart,
              end: allTimeEnd,
              currentUserId: memberId,
              members,
              allApplications,
            });

      const currentUserRank =
        currentEntries.find((e) => e.isCurrentUser)?.rank ?? null;

      res.json({
        currentWeek: {
          start: currentBounds.start.toISOString(),
          end: currentBounds.end.toISOString(),
          entries: currentEntries,
        },
        lastWeek: {
          start: lastBounds.start.toISOString(),
          end: lastBounds.end.toISOString(),
          entries: lastEntries,
        },
        allTime: {
          start: allTimeStart.toISOString(),
          end: allTimeEnd.toISOString(),
          entries: allTimeEntries,
        },
        currentUserRank,
        teamWeek: currentEntries.reduce((s, e) => s + e.applicationCount, 0),
        teamAllTime: allTimeEntries.reduce((s, e) => s + e.applicationCount, 0),
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  app.get(
    "/api/my-leaderboard-rank",
    requireMember,
    async (req: MemberRequest, res) => {
      const memberId = (req.query.applier_id as string) || req.memberId!;
      const bounds = getWeekBoundaries("current");
      const [members, apps] = await Promise.all([
        memberStorage.getMembers(),
        memberStorage.getApplicationsSummary({
          since: getWeekBoundaries("last").start.toISOString(),
        }),
      ]);
      const entries = buildMemberLeaderboardEntries({
        start: bounds.start,
        end: bounds.end,
        currentUserId: memberId,
        members,
        allApplications: apps,
      });
      const rank = entries.find((e) => e.isCurrentUser)?.rank ?? null;
      res.json({ rank, totalAppliers: entries.length });
    },
  );

  app.get("/api/my-notifications", requireMember, (_req, res) => {
    res.json([]);
  });

  // Block legacy list endpoints for members
  app.get("/api/appliers", requireMember, (_req, res) => {
    res.json([]);
  });
  app.get("/api/clients", requireMember, (_req, res) => {
    res.json([]);
  });
  app.get("/api/trainees", requireMember, (_req, res) => {
    res.json([]);
  });
}
