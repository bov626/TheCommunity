import type { Express } from "express";
import {
  requireMember,
  assertOwnResource,
  type MemberRequest,
} from "./memberAuth";
import {
  memberStorage,
  formatLeaderboardName,
  onboardingFromMember,
} from "./memberStorage";
import {
  applicationEffectiveDate,
  getWeekBoundaries,
  buildMemberLeaderboardEntries,
} from "./leaderboard";
import { mergeDemoLeaderboardEntries } from "./demoLeaderboardOverlay";
import { generatePrepDocForApplication } from "./prepDoc";
import { schedulePrepDocGeneration } from "./prepDoc";
import { computeStreakDays } from "./streakUtils";
import {
  buildMemberDocumentObjectPath,
  type MemberDocumentStorageType,
} from "@shared/memberDocumentStorage";
import {
  createSignedMemberDocumentUploadUrl,
  deleteMemberStorageObject,
} from "./memberDocumentStorage";
import {
  validateMemberCanFilter,
  RESUME_REQUIRED_MSG,
} from "./memberApplyValidation";
import { runJobFilterForMember } from "./jobFilterService";
import { applyDuplicateCheckToFilterResult } from "./applicationDuplicateService";
import { runResumeTailorSectionsForMember } from "./resumeTailorService";
import { fetchSynonymousJobTitles, SynonymousTitlesError } from "./synonymousJobTitles";
import {
  syncResumeTextFromStorage,
  syncCoverLetterTextFromStorage,
} from "./memberDocumentText";
import { upsertTourHooliApplication, isTourHooliApplication, ensureHooliInterviewPrepInList } from "./tourHooliApplication";
import { hooliPresetPrepFields } from "@shared/hooliPrepDoc";
import { ensureMemberDailyGoal, canSelectDailyGoal, isAllowedDailyGoal } from "./memberDailyGoal";
import {
  filterMemberDocumentsForGarage,
  INTERVIEW_PREP_NOT_RESUME_MSG,
  isGarageResumeDocument,
  isLikelyInterviewPrepFileName,
} from "@shared/memberDocumentValidation";
import { registerAdminMemberRoutes } from "./adminMemberRoutes";
import { supabase } from "./supabase";
import { sendEmail, isGmailConfigured } from "./gmail";
import {
  buildMagicLinkEmailHtml,
  extractSupabaseActionLink,
} from "./magicLinkEmail";

export function registerMemberRoutes(app: Express) {
  registerAdminMemberRoutes(app);
  app.get("/api/config", (_req, res) => {
    res.json({ previewMode: false });
  });

  app.post("/api/auth/magic-link", async (req, res) => {
    try {
      const email = String(req.body?.email ?? "")
        .trim()
        .toLowerCase();
      const redirectTo = String(req.body?.redirectTo ?? "").trim();

      if (!email) {
        return res.status(400).json({ error: "Email is required." });
      }

      if (!supabase) {
        return res.status(503).json({ error: "Sign-in is not configured." });
      }

      const member = await memberStorage.getMemberByEmail(email);
      if (!member) {
        return res.json({ ok: true, branded: false });
      }

      const gmailConfigured = await isGmailConfigured();
      if (!gmailConfigured) {
        return res.status(501).json({
          error: "Branded email is not configured.",
          fallback: "supabase",
        });
      }

      const defaultRedirect =
        process.env.PUBLIC_APP_URL?.replace(/\/$/, "") ||
        "https://joblab.tech";
      const { data, error } = await supabase.auth.admin.generateLink({
        type: "magiclink",
        email,
        options: {
          redirectTo: redirectTo || `${defaultRedirect}/auth/callback`,
        },
      });

      if (error) {
        console.error("[auth/magic-link] generateLink failed:", error);
        return res.status(400).json({ error: "Could not send magic link." });
      }

      const actionLink = extractSupabaseActionLink(data);
      if (!actionLink) {
        return res.status(500).json({ error: "Could not generate sign-in link." });
      }

      const logoBaseUrl = defaultRedirect;
      const html = buildMagicLinkEmailHtml({
        firstName: member.first_name,
        signInUrl: actionLink,
        logoUrl: `${logoBaseUrl}/job-lab-logo.png`,
      });

      await sendEmail(email, "Sign in to Job Lab", html, {
        fromDisplayName: "Job Lab",
      });

      res.json({ ok: true, branded: true });
    } catch (error) {
      console.error("[auth/magic-link]", error);
      res.status(500).json({ error: "Could not send magic link." });
    }
  });

  // Current member profile
  app.get("/api/me", requireMember, (req: MemberRequest, res) => {
    res.json(req.member);
  });

  app.patch("/api/me/profile", requireMember, async (req: MemberRequest, res) => {
    try {
      const first_name = String(req.body?.first_name ?? "").trim();
      const last_name = String(req.body?.last_name ?? "").trim();
      if (!first_name) {
        return res.status(400).json({ error: "First name is required" });
      }
      const updated = await memberStorage.updateMember(req.memberId!, {
        first_name,
        last_name: last_name || "—",
      });
      if (!updated) return res.status(404).json({ error: "Member not found" });
      res.json(updated);
    } catch (e) {
      console.error("[me/profile]", e);
      res.status(400).json({ error: "Failed to update profile" });
    }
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
      res.json(filterMemberDocumentsForGarage(docs));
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

  const patchOwnMember = async (req: MemberRequest, res: any) => {
    try {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const updated = await memberStorage.updateMember(
        req.params.id,
        req.body,
      );
      if (!updated) return res.status(404).json({ error: "Not found" });
      res.json(updated);
    } catch (e) {
      console.error(e);
      res.status(400).json({ error: "Failed to update profile" });
    }
  };

  app.patch("/api/members/:id", requireMember, patchOwnMember);
  app.patch("/api/clients/:id", requireMember, patchOwnMember);

  app.get(
    "/api/members/:id/onboarding",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const member = await memberStorage.getMember(req.params.id);
      if (!member) return res.status(404).json({ error: "Not found" });
      res.json(onboardingFromMember(member));
    },
  );

  app.patch(
    "/api/members/:id/onboarding",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        if (!assertOwnResource(req, req.params.id)) {
          return res.status(403).json({ error: "Forbidden" });
        }
        const patch: Record<string, unknown> = { ...req.body };
        if (req.body.call_booked === true) {
          patch.status = "applying";
        }
        const updated = await memberStorage.updateMemberOnboarding(
          req.params.id,
          patch,
        );
        if (!updated) return res.status(404).json({ error: "Not found" });
        res.json(onboardingFromMember(updated));
      } catch (e) {
        console.error(e);
        res.status(400).json({ error: "Failed to update onboarding" });
      }
    },
  );

  app.post("/api/onboarding-form", requireMember, async (req: MemberRequest, res) => {
    try {
      const memberId = req.memberId!;
      const {
        name,
        linkedIn,
        resumePath,
        coverLetterPath,
        answers,
        totalPoints,
        tier,
      } = req.body;

      if (!name?.trim()) {
        return res.status(400).json({ error: "Name is required" });
      }

      const updated = await memberStorage.persistOnboardingSubmission(memberId, {
        name: name.trim(),
        linkedIn: linkedIn ?? null,
        resumePath: resumePath ?? null,
        coverLetterPath: coverLetterPath ?? null,
        answers: answers ?? {},
        totalPoints: typeof totalPoints === "number" ? totalPoints : 0,
        tier: tier ?? null,
      });

      if (!updated) return res.status(404).json({ error: "Not found" });
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(400).json({ error: "Failed to submit form" });
    }
  });

  app.get(
    "/api/client-documents/:clientId",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.clientId)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const docs = await memberStorage.getMemberDocuments(req.params.clientId);
      res.json(filterMemberDocumentsForGarage(docs));
    },
  );

  /** Supabase Storage presigned upload (fallback if direct client upload fails). */
  app.post(
    "/api/member/uploads/request-url",
    requireMember,
    async (req: MemberRequest, res) => {
      const { name, documentType } = req.body as {
        name?: string;
        documentType?: MemberDocumentStorageType;
      };
      if (!name || !documentType) {
        return res.status(400).json({
          error: "name and documentType (resume | cover-letter) required",
        });
      }
      if (documentType !== "resume" && documentType !== "cover-letter") {
        return res.status(400).json({ error: "Invalid documentType" });
      }
      try {
        const objectPath = buildMemberDocumentObjectPath(
          req.memberId!,
          documentType,
          name,
        );
        const { uploadURL, objectPath: path } =
          await createSignedMemberDocumentUploadUrl(objectPath);
        res.json({ uploadURL, objectPath: path });
      } catch (e) {
        console.error("[uploads/request-url]", e);
        res.status(500).json({ error: "Failed to create upload URL" });
      }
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
      res.json(filterMemberDocumentsForGarage(docs));
    },
  );

  app.post(
    "/api/clients/:id/documents",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      const { document_type, file_url, file_name, object_path } = req.body;
      const url = file_url || object_path;
      if (!document_type || !url || !file_name) {
        return res.status(400).json({
          error: "document_type, file_url (or object_path), and file_name required",
        });
      }
      if (
        (document_type === "resume" || document_type === "cover-letter") &&
        isLikelyInterviewPrepFileName(file_name)
      ) {
        return res.status(400).json({ error: INTERVIEW_PREP_NOT_RESUME_MSG });
      }
      const allowed = ["resume", "cover-letter", "linkedin"];
      if (!allowed.includes(document_type)) {
        return res.status(400).json({ error: "Invalid document_type" });
      }
      try {
        const doc = await memberStorage.upsertMemberDocument(req.params.id, {
          document_type,
          file_url: url,
          file_name,
          content_type: req.body.content_type,
        });
        if (document_type === "resume") {
          void syncResumeTextFromStorage(
            req.params.id,
            url,
            file_name,
          ).catch((err) => console.error("[resume-text]", err));
        } else if (document_type === "cover-letter") {
          void syncCoverLetterTextFromStorage(
            req.params.id,
            url,
            file_name,
          ).catch((err) => console.error("[cover-letter-text]", err));
        }
        res.status(201).json(doc);
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to save document" });
      }
    },
  );

  app.post("/api/job-filter", requireMember, async (req: MemberRequest, res) => {
    try {
      const { job_description } = req.body as { job_description?: string };
      const memberId = req.memberId!;
      if (!job_description?.trim()) {
        return res.status(400).json({ error: "Missing job_description" });
      }

      let member = await memberStorage.getMember(memberId);
      if (!member) {
        return res.status(404).json({ error: "Member not found" });
      }

      const docs = filterMemberDocumentsForGarage(
        await memberStorage.getMemberDocuments(memberId),
      );
      const gate = validateMemberCanFilter(member, docs);
      if (!gate.ok) {
        return res.status(gate.status).json({ error: gate.error });
      }

      if (!member.resume_text?.trim()) {
        const resumeDoc = docs.find((d) => isGarageResumeDocument(d));
        if (resumeDoc?.object_path) {
          await syncResumeTextFromStorage(
            memberId,
            resumeDoc.object_path,
            resumeDoc.file_name || "resume.pdf",
          );
          member = (await memberStorage.getMember(memberId)) ?? member;
        }
      }

      if (!member.resume_text?.trim()) {
        return res.status(400).json({ error: RESUME_REQUIRED_MSG });
      }

      const filterResult = await applyDuplicateCheckToFilterResult(
        memberId,
        await runJobFilterForMember(member, job_description.trim()),
        job_description.trim(),
      );
      res.json(filterResult);
    } catch (e) {
      console.error("[job-filter]", e);
      res.status(500).json({ error: "Failed to filter job" });
    }
  });

  app.post(
    "/api/resume-tailor-sections",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const { job_description } = req.body as { job_description?: string };
        const memberId = req.memberId!;
        if (!job_description?.trim()) {
          return res.status(400).json({ error: "Missing job_description" });
        }

        let member = await memberStorage.getMember(memberId);
        if (!member) {
          return res.status(404).json({ error: "Member not found" });
        }

        const docs = filterMemberDocumentsForGarage(
          await memberStorage.getMemberDocuments(memberId),
        );

        if (!member.resume_text?.trim()) {
          const resumeDoc = docs.find((d) => isGarageResumeDocument(d));
          if (resumeDoc?.object_path) {
            await syncResumeTextFromStorage(
              memberId,
              resumeDoc.object_path,
              resumeDoc.file_name || "resume.pdf",
            );
            member = (await memberStorage.getMember(memberId)) ?? member;
          }
        }

        if (!member.resume_text?.trim()) {
          return res.status(400).json({ error: RESUME_REQUIRED_MSG });
        }

        const result = await runResumeTailorSectionsForMember(
          member,
          job_description.trim(),
        );
        res.json(result);
      } catch (e) {
        console.error("[resume-tailor-sections]", e);
        const message =
          e instanceof Error ? e.message : "Failed to tailor resume";
        if (message === "RESUME_TEXT_MISSING") {
          return res.status(400).json({ error: RESUME_REQUIRED_MSG });
        }
        if (message === "API key not configured") {
          return res.status(503).json({ error: message });
        }
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    "/api/synonymous-job-titles",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const { titles, limit } = req.body as {
          titles?: string[];
          limit?: number;
        };
        if (!Array.isArray(titles) || titles.length === 0) {
          return res.status(400).json({ error: "At least one job title required" });
        }
        const maxResults =
          typeof limit === "number" && Number.isFinite(limit)
            ? Math.max(1, Math.min(Math.floor(limit), 10))
            : 10;
        const synonymous = await fetchSynonymousJobTitles(titles, maxResults);
        res.json({ titles: synonymous });
      } catch (e) {
        console.error("[synonymous-job-titles]", e);
        if (e instanceof SynonymousTitlesError) {
          return res.status(e.statusCode).json({ error: e.message });
        }
        res.status(500).json({ error: "Failed to generate synonymous titles" });
      }
    },
  );

  app.delete(
    "/api/clients/:id/documents/:documentType",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.id)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      try {
        const docs = await memberStorage.getMemberDocuments(req.params.id);
        const existing = docs.find(
          (d) => d.document_type === req.params.documentType,
        );
        const storedPath = existing?.object_path ?? null;
        await deleteMemberStorageObject(storedPath);
        await memberStorage.deleteMemberDocument(
          req.params.id,
          req.params.documentType,
        );
        if (req.params.documentType === "resume") {
          await memberStorage.updateMember(req.params.id, {
            resume_text: null,
            resume_url: null,
          });
        }
        res.status(204).send();
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to delete document" });
      }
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

      const dailyGoal = await ensureMemberDailyGoal(req.params.memberId);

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
        const appDate = applicationEffectiveDate(app);
        return appDate >= startOfDay && appDate < endOfDay;
      });

      const weekApps = memberApps.filter((app) => {
        const appDate = applicationEffectiveDate(app);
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

      const remaining = Math.max(0, dailyGoal - todayApps.length);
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
      const denialApps = memberApps.filter(
        (a) => a.status?.toLowerCase() === "rejected",
      );
      const totalForRates = memberApps.length || 1;
      const interviewRate = Math.round(
        (interviewApps.length / totalForRates) * 100,
      );
      const responseRate = Math.round(
        ((interviewApps.length + denialApps.length) / totalForRates) * 100,
      );

      const streakDays = computeStreakDays(memberApps, dailyGoal, now);

      res.json({
        dailyApps: todayApps.length,
        dailyGoal: dailyGoal,
        timeWorked,
        avgTimePerApp,
        projectedFinish,
        weeklyApps: weekApps.length,
        interviewRate,
        responseRate,
        interviewCount: interviewApps.length,
        denialCount: denialApps.length,
        totalApps: memberApps.length,
        streakDays,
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
      const dailyGoal = await ensureMemberDailyGoal(req.params.id);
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
        const d = applicationEffectiveDate(app);
        return d >= startOfDay && d < endOfDay;
      });
      const weekApps = memberApps.filter((app) => {
        const d = applicationEffectiveDate(app);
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
        dailyGoal,
        timeWorked: `${Math.floor(totalSeconds / 3600)}:${String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0")}`,
        avgTimePerApp:
          todayApps.length > 0
            ? `${Math.floor(avgSeconds / 60)}:${String(avgSeconds % 60).padStart(2, "0")}`
            : "-",
        projectedFinish:
          todayApps.length >= dailyGoal
            ? "Done!"
            : avgSeconds > 0
              ? `${Math.ceil(((dailyGoal - todayApps.length) * avgSeconds) / 60)}m`
              : "-",
        weeklyApps: weekApps.length,
        weeklyEarnings: 0,
        dailyEarnings: 0,
        estimatedBasePay: 0,
        interviewCount: memberApps.filter(
          (a) => a.status?.toLowerCase() === "interview",
        ).length,
        denialCount: memberApps.filter(
          (a) => a.status?.toLowerCase() === "rejected",
        ).length,
        interviewRate: (() => {
          const n = memberApps.length || 1;
          const i = memberApps.filter(
            (a) => a.status?.toLowerCase() === "interview",
          ).length;
          return Math.round((i / n) * 100);
        })(),
        responseRate: (() => {
          const n = memberApps.length || 1;
          const r = memberApps.filter((a) => {
            const s = a.status?.toLowerCase();
            return s === "interview" || s === "rejected";
          }).length;
          return Math.round((r / n) * 100);
        })(),
        jobsWaiting: 0,
        totalApps: memberApps.length,
        streakDays: computeStreakDays(memberApps, dailyGoal, now),
      });
    },
  );

  app.patch(
    "/api/members/:memberId/daily-goal",
    requireMember,
    async (req: MemberRequest, res) => {
      if (!assertOwnResource(req, req.params.memberId)) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const dailyGoal = Number(req.body?.daily_goal);
      if (!isAllowedDailyGoal(dailyGoal)) {
        return res.status(400).json({ error: "Invalid daily goal." });
      }

      try {
        const memberApps = await memberStorage.getApplicationsSummary({
          memberId: req.params.memberId,
        });
        const check = canSelectDailyGoal(dailyGoal, memberApps);
        if (!check.ok) {
          return res.status(403).json({ error: check.reason });
        }

        await memberStorage.updateMember(req.params.memberId, {
          daily_application_target: dailyGoal,
        });

        res.json({ dailyGoal });
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to update daily goal" });
      }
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
      const data = await ensureHooliInterviewPrepInList(result.data);
      res.json({
        data,
        total: result.total,
        interviews: data.filter(
          (a) => a.status?.toLowerCase() === "interview",
        ).length,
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
    "/api/applications/tour-hooli",
    requireMember,
    async (req: MemberRequest, res) => {
      try {
        const application = await upsertTourHooliApplication(req.memberId!);
        res.status(201).json(application);
      } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to create tour application" });
      }
    },
  );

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

        if (company_name.trim().toLowerCase() === "hooli") {
          const application = await upsertTourHooliApplication(memberId, {
            job_title,
            company_name,
            job_url,
            duration_seconds: duration_seconds || 0,
            job_description: job_description || null,
            client_gpt_answers: client_gpt_answers || null,
            source: "LinkedIn",
          });
          return res.json(application);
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
          if (isTourHooliApplication(currentApp)) {
            if (!currentApp.prep_doc && !updates.prep_doc) {
              Object.assign(updates, hooliPresetPrepFields());
            }
          } else {
            schedulePrepDocGeneration(req.params.id);
          }
        }

        const updated = await memberStorage.updateApplication(
          req.params.id,
          updates,
        );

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
        console.error("[generate-prep]", e);
        const message =
          e instanceof Error ? e.message : "Failed to generate prep doc";
        res.status(500).json({ error: message });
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

      const currentEntries = mergeDemoLeaderboardEntries(
        buildMemberLeaderboardEntries({
          start: currentBounds.start,
          end: currentBounds.end,
          currentUserId: memberId,
          members,
          allApplications,
        }),
        memberId,
      );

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

      const teamWeek = currentEntries.reduce(
        (s, e) => s + e.applicationCount,
        0,
      );
      const teamAllTime = allTimeEntries.reduce(
        (s, e) => s + e.applicationCount,
        0,
      );
      res.json({
        currentWeek: {
          startDate: currentBounds.start.toISOString(),
          endDate: currentBounds.end.toISOString(),
          entries: currentEntries,
        },
        lastWeek: {
          startDate: lastBounds.start.toISOString(),
          endDate: lastBounds.end.toISOString(),
          entries: lastEntries,
        },
        allTime: {
          entries: allTimeEntries,
        },
        currentUserRank,
        teamTotal: {
          week: teamWeek,
          month: teamWeek,
          allTime: teamAllTime,
        },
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
      const entries = mergeDemoLeaderboardEntries(
        buildMemberLeaderboardEntries({
          start: bounds.start,
          end: bounds.end,
          currentUserId: memberId,
          members,
          allApplications: apps,
        }),
        memberId,
      );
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
