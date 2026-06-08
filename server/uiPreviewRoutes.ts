import type { Express, Request } from "express";
import {
  PREVIEW_MEMBER_ID,
  PREVIEW_NEWBITE_ID,
  PREVIEW_QUEST_DONE_ID,
  previewOnboardingState,
  previewNewbiteOnboardingState,
  previewQuestDoneOnboardingState,
  previewMember,
  previewNewbiteMember,
  previewQuestDoneMember,
  previewDocuments,
  previewNewbiteStats,
  SAMPLE_RESUME_PDF,
  SAMPLE_COVER_PDF,
  previewApplications,
  previewStats,
  buildLeaderboardEntries,
  type PreviewApplication,
} from "./previewMockData";
import { dedupeHooliApplications } from "./tourHooliApplication";
import { computeStreakDays } from "./streakUtils";
import {
  canSelectDailyGoal,
  isAllowedDailyGoal,
  resolveMemberDailyGoal,
} from "./memberDailyGoal";
import {
  applicationEffectiveDate,
  getWeekBoundaries,
} from "./leaderboard";
import { mergeDemoLeaderboardEntries } from "./demoLeaderboardOverlay";
import { getPreviewMemberId } from "./previewAccount";
import { validateMemberCanFilter } from "./memberApplyValidation";
import {
  applicationIdentityMatches,
  resolveApplicationIdentityFromFilter,
} from "@shared/applicationIdentity";
import { isLikelyInterviewPrepFileName } from "@shared/memberDocumentValidation";
import {
  hooliPresetPrepFields,
  isHooliCompanyName,
} from "@shared/hooliPrepDoc";

type OnboardingState = {
  questionnaire_completed: boolean;
  call_booked: boolean;
};

const onboardingByMember: Record<string, OnboardingState> = {
  [PREVIEW_MEMBER_ID]: { ...previewOnboardingState },
  [PREVIEW_NEWBITE_ID]: { ...previewNewbiteOnboardingState },
  [PREVIEW_QUEST_DONE_ID]: { ...previewQuestDoneOnboardingState },
};

const membersById: Record<string, Record<string, unknown>> = {
  [PREVIEW_MEMBER_ID]: { ...previewMember },
  [PREVIEW_NEWBITE_ID]: { ...previewNewbiteMember },
  [PREVIEW_QUEST_DONE_ID]: { ...previewQuestDoneMember },
};

const applicationsByMember: Record<string, PreviewApplication[]> = {
  [PREVIEW_MEMBER_ID]: [...previewApplications],
  [PREVIEW_NEWBITE_ID]: [],
  [PREVIEW_QUEST_DONE_ID]: [],
};

const docsByMember: Record<string, typeof previewDocuments> = {
  [PREVIEW_MEMBER_ID]: previewDocuments.map((d) => ({ ...d })),
  [PREVIEW_NEWBITE_ID]: [],
  [PREVIEW_QUEST_DONE_ID]: [],
};

const questionnaireSubmissions: Record<string, unknown> = {};

function inferPreviewDocumentContentType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".doc")) return "application/msword";
  return "application/pdf";
}

function upsertPreviewMemberDocument(
  memberId: string,
  documentType: "resume" | "cover-letter",
  fileUrl: string,
  fileName: string,
) {
  const row = {
    id: `doc-${documentType}-${Date.now()}`,
    client_id: memberId,
    document_type: documentType,
    object_path: fileUrl,
    file_url: fileUrl,
    file_name: fileName,
    content_type: inferPreviewDocumentContentType(fileName),
    created_at: new Date().toISOString(),
  };
  const store = docsByMember[memberId] ?? (docsByMember[memberId] = []);
  const idx = store.findIndex((d) => d.document_type === documentType);
  if (idx >= 0) store[idx] = row;
  else store.push(row);
  return row;
}

function previewDailyGoal(memberId: string): number {
  const member = membersById[memberId];
  return resolveMemberDailyGoal(
    member as { daily_application_target?: number } | undefined,
  );
}

function assertMemberAccess(req: Request, paramId: string): boolean {
  return paramId === getPreviewMemberId(req);
}

export function registerUiPreviewRoutes(app: Express) {
  console.log(
    "[community-hub] UI PREVIEW MODE — use account selector (Alex / newbite). Set SUPABASE_URL for production.",
  );

  app.get("/api/config", (_req, res) => {
    res.json({
      previewMode: true,
      seededData: true,
      message: "UI preview — switch accounts at the top of the page.",
    });
  });

  app.get("/api/me", (req, res) => {
    const id = getPreviewMemberId(req);
    res.json(membersById[id] ?? membersById[PREVIEW_MEMBER_ID]);
  });

  app.patch("/api/me/profile", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const first_name = String(req.body?.first_name ?? "").trim();
    const last_name = String(req.body?.last_name ?? "").trim();
    if (!first_name) {
      return res.status(400).json({ error: "First name is required" });
    }
    if (!membersById[memberId]) {
      return res.status(404).json({ error: "Member not found" });
    }
    membersById[memberId] = {
      ...membersById[memberId],
      first_name,
      last_name: last_name || "—",
    };
    res.json(membersById[memberId]);
  });

  app.get("/api/members/:id/onboarding", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(404).json({ error: "Not found" });
    const id = req.params.id;
    // Test fixture: always return questionnaire done, step 2 unlocked.
    if (id === PREVIEW_QUEST_DONE_ID) {
      onboardingByMember[id] = { ...previewQuestDoneOnboardingState };
    }
    res.json(onboardingByMember[id] ?? previewNewbiteOnboardingState);
  });

  app.patch("/api/members/:id/onboarding", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(404).json({ error: "Not found" });
    const id = req.params.id;
    onboardingByMember[id] = {
      ...(onboardingByMember[id] ?? previewNewbiteOnboardingState),
      ...req.body,
    };
    if (req.body.call_booked && membersById[id]) {
      membersById[id] = { ...membersById[id], status: "applying" };
    }
    res.json(onboardingByMember[id]);
  });

  app.patch("/api/clients/:id", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(403).json({ error: "Forbidden" });
    membersById[req.params.id] = { ...membersById[req.params.id], ...req.body };
    res.json(membersById[req.params.id]);
  });

  app.get("/api/members/:id", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(404).json({ error: "Not found" });
    res.json(membersById[req.params.id]);
  });

  app.get("/api/clients/:id", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(404).json({ error: "Not found" });
    res.json(membersById[req.params.id]);
  });

  app.get("/api/clients/:id/documents", (req, res) => {
    if (!assertMemberAccess(req, req.params.id))
      return res.status(403).json({ error: "Forbidden" });
    res.json(docsByMember[req.params.id] ?? []);
  });

  app.post("/api/clients/:id/documents", (req, res) => {
    const id = req.params.id;
    if (!assertMemberAccess(req, id))
      return res.status(403).json({ error: "Forbidden" });
    const { document_type, file_url, file_name, object_path, content_type } =
      req.body;
    const url = file_url || object_path;
    if (!document_type || !url || !file_name) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const row = upsertPreviewMemberDocument(
      id,
      document_type,
      url,
      file_name,
    );
    if (content_type) row.content_type = content_type;
    res.status(201).json(row);
  });

  app.delete("/api/clients/:id/documents/:documentType", (req, res) => {
    const id = req.params.id;
    if (!assertMemberAccess(req, id))
      return res.status(403).json({ error: "Forbidden" });
    const store = docsByMember[id] ?? [];
    const idx = store.findIndex(
      (d) => d.document_type === req.params.documentType,
    );
    if (idx >= 0) store.splice(idx, 1);
    res.status(204).send();
  });

  app.get("/api/applier-stats/:id", (req, res) => {
    const id = req.params.id;
    if (!assertMemberAccess(req, id))
      return res.status(404).json({ error: "Not found" });
    const apps = [...(applicationsByMember[id] ?? [])] as PreviewApplication[];
    const base = id === PREVIEW_NEWBITE_ID ? previewNewbiteStats : previewStats;
    const dailyGoal = previewDailyGoal(id);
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
    const todayApps = apps.filter((a) => {
      const d = applicationEffectiveDate(a);
      return d >= startOfDay && d < endOfDay;
    });
    const weekApps = apps.filter((a) => {
      const d = applicationEffectiveDate(a);
      return d >= weekStart && d < weekEnd;
    });
    const total = apps.length || 1;
    const interviews = apps.filter(
      (a) => a.status?.toLowerCase() === "interview",
    ).length;
    const denials = apps.filter(
      (a) => a.status?.toLowerCase() === "rejected",
    ).length;
    const computedStreak = computeStreakDays(apps, dailyGoal);
    const totalSeconds = todayApps.reduce(
      (s, a) => s + (a.duration_seconds || 0),
      0,
    );
    const avgSeconds =
      todayApps.length > 0
        ? Math.round(totalSeconds / todayApps.length)
        : 0;
    res.json({
      ...base,
      dailyGoal,
      dailyApps: todayApps.length,
      weeklyApps: weekApps.length,
      totalApps: apps.length,
      timeWorked: `${Math.floor(totalSeconds / 3600)}:${String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0")}`,
      avgTimePerApp:
        todayApps.length > 0
          ? `${Math.floor(avgSeconds / 60)}:${String(avgSeconds % 60).padStart(2, "0")}`
          : "-",
      interviewCount: interviews,
      denialCount: denials,
      interviewRate: apps.length ? Math.round((interviews / total) * 100) : 0,
      responseRate: apps.length
        ? Math.round(((interviews + denials) / total) * 100)
        : 0,
      streakDays: computedStreak > 0 ? computedStreak : base.streakDays,
    });
  });

  app.patch("/api/members/:memberId/daily-goal", (req, res) => {
    const memberId = req.params.memberId;
    if (!assertMemberAccess(req, memberId)) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const dailyGoal = Number(req.body?.daily_goal);
    if (!isAllowedDailyGoal(dailyGoal)) {
      return res.status(400).json({ error: "Invalid daily goal." });
    }

    const apps = [...(applicationsByMember[memberId] ?? [])] as PreviewApplication[];
    const check = canSelectDailyGoal(dailyGoal, apps);
    if (!check.ok) {
      return res.status(403).json({ error: check.reason });
    }

    if (!membersById[memberId]) {
      return res.status(404).json({ error: "Member not found" });
    }

    membersById[memberId] = {
      ...membersById[memberId],
      daily_application_target: dailyGoal,
    };

    res.json({ dailyGoal });
  });

  app.get("/api/applications", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const clientId = (req.query.client_id as string) || memberId;
    if (!assertMemberAccess(req, clientId))
      return res.status(403).json({ error: "Forbidden" });
    const search = ((req.query.search as string) || "").toLowerCase();
    let data = dedupeHooliApplications([
      ...(applicationsByMember[clientId] ?? []),
    ] as PreviewApplication[]);
    applicationsByMember[clientId] = data;
    if (search) {
      data = data.filter(
        (a) =>
          a.company_name.toLowerCase().includes(search) ||
          a.job_title.toLowerCase().includes(search),
      );
    }
    data = data.map((app) => {
      if (
        isHooliCompanyName(app.company_name) &&
        app.status?.toLowerCase() === "interview" &&
        !app.prep_doc
      ) {
        const updated = { ...app, ...hooliPresetPrepFields() };
        const store = applicationsByMember[clientId] ?? [];
        const idx = store.findIndex((row) => row.id === app.id);
        if (idx >= 0) store[idx] = updated;
        return updated;
      }
      return app;
    });
    res.json({
      data,
      total: data.length,
      interviews: data.filter(
        (a) => a.status?.toLowerCase() === "interview",
      ).length,
      offers: 0,
      page: 1,
      limit: 50,
    });
  });

  app.post("/api/applications/tour-hooli", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const list =
      applicationsByMember[memberId] ?? (applicationsByMember[memberId] = []);
    const nonHooli = list.filter(
      (a) => a.company_name?.toLowerCase() !== "hooli",
    );
    const existing = list.find((a) => a.company_name?.toLowerCase() === "hooli");
    const row = {
      ...(existing ?? {}),
      id: existing?.id ?? `app-hooli-${Date.now()}`,
      member_id: memberId,
      applier_id: memberId,
      client_id: memberId,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Head Dreamer",
      company_name: "Hooli",
      job_url: "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)",
      source: "LinkedIn",
      applied_at: new Date().toISOString(),
      applied_date: new Date().toISOString().split("T")[0],
      created_at: new Date().toISOString(),
      duration_seconds: existing?.duration_seconds ?? 0,
    } as PreviewApplication;
    applicationsByMember[memberId] = [row, ...nonHooli];
    res.status(existing ? 200 : 201).json(row);
  });

  app.post("/api/applications/manual-linkedin", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const list =
      applicationsByMember[memberId] ?? (applicationsByMember[memberId] = []);
    const company = (req.body.company_name || "Company").trim();
    const isHooli = company.toLowerCase() === "hooli";

    if (isHooli) {
      const nonHooli = list.filter(
        (a) => a.company_name?.toLowerCase() !== "hooli",
      );
      const existing = list.find(
        (a) => a.company_name?.toLowerCase() === "hooli",
      );
      const row = {
        ...(existing ?? {}),
        id: existing?.id ?? `app-hooli-${Date.now()}`,
        member_id: memberId,
        applier_id: memberId,
        client_id: memberId,
        status: "applied",
        feed_job_id: -1,
        feed_source: "manual",
        job_title: req.body.job_title || "Head Dreamer",
        company_name: "Hooli",
        job_url:
          req.body.job_url ||
          "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)",
        linkedin_url: req.body.job_url,
        source: "LinkedIn",
        applied_at: new Date().toISOString(),
        applied_date: new Date().toISOString().split("T")[0],
        created_at: existing?.created_at ?? new Date().toISOString(),
        duration_seconds: req.body.duration_seconds || 360,
        job_description: req.body.job_description,
        client_gpt_answers: req.body.client_gpt_answers,
      } as PreviewApplication;
      applicationsByMember[memberId] = [row, ...nonHooli];
      return res.status(existing ? 200 : 201).json(row);
    }

    const row = {
      id: `app-${Date.now()}`,
      member_id: memberId,
      applier_id: memberId,
      client_id: memberId,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: req.body.job_title || "New Role",
      company_name: req.body.company_name || "Company",
      job_url: req.body.job_url || "https://example.com",
      linkedin_url: req.body.job_url,
      source: "LinkedIn",
      applied_at: new Date().toISOString(),
      applied_date: new Date().toISOString().split("T")[0],
      created_at: new Date().toISOString(),
      duration_seconds: req.body.duration_seconds || 360,
      job_description: req.body.job_description,
      client_gpt_answers: req.body.client_gpt_answers,
    };
    const list = applicationsByMember[memberId] ?? (applicationsByMember[memberId] = []);
    list.unshift(row as PreviewApplication);
    res.status(201).json(row);
  });

  app.patch("/api/applications/:id", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const list = applicationsByMember[memberId] ?? [];
    const idx = list.findIndex((a) => a.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: "Not found" });
    const current = list[idx];
    const updates = { ...req.body };
    const becomingInterview =
      updates.status?.toLowerCase() === "interview" &&
      current.status?.toLowerCase() !== "interview";
    if (
      becomingInterview &&
      isHooliCompanyName(current.company_name) &&
      !current.prep_doc &&
      !updates.prep_doc
    ) {
      Object.assign(updates, hooliPresetPrepFields());
    }
    list[idx] = { ...current, ...updates };
    res.json(list[idx]);
  });

  app.post("/api/applications/:id/generate-prep", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const list = applicationsByMember[memberId] ?? [];
    const idx = list.findIndex((a) => a.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: "Not found" });
    list[idx].prep_doc =
      "## Preview prep doc\n\nFull prep content would appear here after generation.";
    list[idx].prep_doc_reviewed_at = new Date().toISOString();
    res.json({ success: true, prep_doc: list[idx].prep_doc });
  });

  app.post("/api/job-filter", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const member = membersById[memberId] ?? membersById[PREVIEW_MEMBER_ID];
    const docs = docsByMember[memberId] ?? [];
    const { job_description } = req.body as { job_description?: string };

    if (!job_description?.trim()) {
      return res.status(400).json({ error: "Missing job_description" });
    }

    const gate = validateMemberCanFilter(
      member as typeof previewMember,
      docs,
    );
    if (!gate.ok) {
      return res.status(gate.status).json({ error: gate.error });
    }

    const baseResult = {
      decision: "CONTINUE" as const,
      match_strength: "strong" as const,
      reason: "Strong match for your target titles and skills.",
      skip_category: "none",
      job_title: "Senior Product Manager",
      company: "Preview Corp",
    };

    const identity = resolveApplicationIdentityFromFilter(
      baseResult,
      job_description.trim(),
    );
    if (identity) {
      const apps = applicationsByMember[memberId] ?? [];
      const duplicate = apps.find((app) =>
        applicationIdentityMatches(identity, app),
      );
      if (duplicate) {
        const when = duplicate.applied_at ?? duplicate.applied_date ?? null;
        const whenLabel = when
          ? new Date(when).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "previously";
        return res.json({
          ...baseResult,
          decision: "HARD_SKIP",
          match_strength: "none",
          skip_category: "duplicate",
          reason: `You already applied to ${duplicate.job_title} at ${duplicate.company_name} (${whenLabel}).`,
          duplicate_of: {
            id: duplicate.id,
            job_title: duplicate.job_title,
            company_name: duplicate.company_name,
            applied_at: duplicate.applied_at ?? null,
            applied_date: duplicate.applied_date ?? null,
          },
        });
      }
    }

    res.json(baseResult);
  });

  app.post("/api/synonymous-job-titles", (req, res) => {
    const input = (req.body.titles as string[]) || [];
    const maxResults = Math.max(
      1,
      Math.min(
        typeof req.body.limit === "number" && Number.isFinite(req.body.limit)
          ? Math.floor(req.body.limit)
          : 10,
        10,
      ),
    );
    const mockByTitle: Record<string, string[]> = {
      "product manager": [
        "Product Manager",
        "Senior Product Manager",
        "Product Owner",
        "Technical Product Manager",
      ],
      "project manager": [
        "Project Manager",
        "Senior Project Manager",
        "Program Manager",
        "Technical Project Manager",
      ],
    };
    const seen = new Set<string>();
    const results: string[] = [];
    for (const title of input) {
      if (results.length >= maxResults) break;
      const key = title.trim().toLowerCase();
      const synonyms =
        mockByTitle[key] ||
        Object.entries(mockByTitle).find(([k]) => key.includes(k))?.[1] || [
          title.trim(),
          `${title.trim()} (Lead)`,
        ];
      for (const s of synonyms) {
        if (results.length >= maxResults) break;
        const lk = s.toLowerCase();
        if (!seen.has(lk)) {
          seen.add(lk);
          results.push(s);
        }
      }
    }
    res.json({ titles: results });
  });

  app.post("/api/client-gpt-answer", (req, res) => {
    res.json({
      answer: `I have 7 years of product experience and have led roadmap initiatives that increased activation by 22%. Regarding: "${req.body.question || "this question"}"`,
    });
  });

  app.post("/api/client-gpt-answers", (req, res) => {
    const questions = (req.body.questions as string[]) || [];
    res.json({
      answers: questions.map(
        (q) =>
          `Experienced PM with B2B SaaS background — strong fit for "${q}".`,
      ),
    });
  });

  app.post("/api/uploads/request-url", (req, res) => {
    const name = req.body.name || "upload.bin";
    const objectPath = `preview://${getPreviewMemberId(req)}/${Date.now()}-${name}`;
    res.json({
      uploadURL: "/api/uploads/preview-upload-noop",
      objectPath,
    });
  });

  app.put("/api/uploads/preview-upload-noop", (_req, res) => {
    res.status(200).send();
  });

  app.post("/api/onboarding-form", (req, res) => {
    const memberId = getPreviewMemberId(req);
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Name is required" });

    const answers = (req.body.answers ?? {}) as Record<string, string>;
    const resumeName = answers.resumeFileName?.trim() || "resume.pdf";
    const coverName = answers.coverLetterFileName?.trim() || "cover-letter.pdf";
    const resumePath = req.body.resumePath?.trim() || null;
    const coverPath = req.body.coverLetterPath?.trim() || null;
    const validResumePath =
      resumePath && !isLikelyInterviewPrepFileName(resumeName)
        ? resumePath
        : null;
    const validCoverPath =
      coverPath && !isLikelyInterviewPrepFileName(coverName)
        ? coverPath
        : null;

    questionnaireSubmissions[memberId] = {
      ...req.body,
      submittedAt: new Date().toISOString(),
    };
    onboardingByMember[memberId] = {
      ...(onboardingByMember[memberId] ?? previewNewbiteOnboardingState),
      questionnaire_completed: true,
    };
    if (membersById[memberId]) {
      const parts = String(name).trim().split(/\s+/).filter(Boolean);
      membersById[memberId] = {
        ...membersById[memberId],
        first_name: parts[0] ?? membersById[memberId].first_name,
        last_name: parts.slice(1).join(" ") || "—",
        linkedin_url: req.body.linkedIn ?? null,
        resume_url: validResumePath,
        cover_letter_url: validCoverPath,
        onboarding_transcript: JSON.stringify({
          answers: req.body.answers ?? {},
          totalPoints: req.body.totalPoints ?? 0,
          tier: req.body.tier ?? null,
          linkedIn: req.body.linkedIn ?? null,
          resumePath: validResumePath,
          coverLetterPath: validCoverPath,
          submittedAt: new Date().toISOString(),
        }),
      };
    }

    if (validResumePath) {
      upsertPreviewMemberDocument(
        memberId,
        "resume",
        validResumePath,
        resumeName,
      );
    }
    if (validCoverPath) {
      upsertPreviewMemberDocument(
        memberId,
        "cover-letter",
        validCoverPath,
        coverName,
      );
    }

    res.json({ success: true });
  });

  app.get("/api/leaderboard", (req, res) => {
    const memberId = (req.query.applier_id as string) || getPreviewMemberId(req);
    const memberProfile = membersById[memberId] as {
      first_name?: string;
      last_name?: string;
    };
    const memberApps = applicationsByMember[memberId] ?? [];
    const currentBounds = getWeekBoundaries("current");
    const lastBounds = getWeekBoundaries("last");
    const entries = mergeDemoLeaderboardEntries(
      buildLeaderboardEntries(memberId, memberApps, memberProfile),
      memberId,
    );
    const teamWeek = entries.reduce((s, e) => s + e.applicationCount, 0);
    res.json({
      currentWeek: {
        startDate: currentBounds.start.toISOString(),
        endDate: currentBounds.end.toISOString(),
        entries,
      },
      lastWeek: {
        startDate: lastBounds.start.toISOString(),
        endDate: lastBounds.end.toISOString(),
        entries: entries.map((e, i) => ({
          ...e,
          applicationCount: e.isCurrentUser
            ? e.applicationCount
            : Math.max(0, e.applicationCount - 12),
          rank: i + 1,
        })),
      },
      allTime: {
        entries: entries.map((e) => ({
          ...e,
          applicationCount: e.isCurrentUser
            ? memberApps.length
            : e.applicationCount * 4,
        })),
      },
      currentUserRank: entries.find((e) => e.isCurrentUser)?.rank ?? null,
      teamTotal: {
        week: teamWeek,
        month: teamWeek,
        allTime: entries.reduce((s, e) => s + e.applicationCount, 0),
      },
    });
  });

  app.get("/api/my-leaderboard-rank", (req, res) => {
    const memberId = (req.query.applier_id as string) || getPreviewMemberId(req);
    const rank =
      buildLeaderboardEntries(memberId).find((e) => e.isCurrentUser)?.rank ?? 1;
    res.json({ rank, totalAppliers: 12 });
  });

  app.get("/api/my-notifications", (_req, res) => res.json([]));
  app.get("/api/appliers", (_req, res) => res.json([]));
  app.get("/api/clients", (_req, res) => res.json([]));
  app.get("/api/trainees", (_req, res) => res.json([]));
}
