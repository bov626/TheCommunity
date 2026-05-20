import type { Express } from "express";

const MEMBER_ID = "00000000-0000-4000-8000-000000000001";

const onboardingState = {
  questionnaire_completed: false,
  call_booked: false,
};

const mockMember = {
  id: MEMBER_ID,
  email: "preview@jumpseat.com",
  first_name: "Alex",
  last_name: "Rivera",
  daily_application_target: 25,
  target_job_titles: ["Product Manager", "Program Manager"],
  required_skills: ["SQL", "Stakeholder management"],
  nice_to_have_skills: ["Python"],
  exclude_keywords: ["unpaid", "intern"],
  years_of_experience: 5,
  seniority_levels: ["Mid", "Senior"],
  min_salary: 120000,
  job_criteria_signoff: true,
  resume_approved: true,
  cover_letter_approved: false,
  status: "applying",
};

type MockApp = {
  id: string;
  member_id: string;
  applier_id: string;
  client_id: string;
  status: string;
  feed_job_id: number;
  job_title: string;
  company_name: string;
  job_url: string;
  applied_at: string;
  applied_date: string;
  duration_seconds: number;
  job_description?: string;
  prep_doc?: string | null;
  prep_doc_reviewed_at?: string | null;
};

const mockApplications: MockApp[] = [
  {
    id: "app-001",
    member_id: MEMBER_ID,
    applier_id: MEMBER_ID,
    client_id: MEMBER_ID,
    status: "applied",
    feed_job_id: -1,
    job_title: "Senior Product Manager",
    company_name: "Acme Corp",
    job_url: "https://example.com/jobs/1",
    applied_at: new Date().toISOString(),
    applied_date: new Date().toISOString().split("T")[0],
    duration_seconds: 420,
    job_description: "Lead product initiatives for B2B SaaS platform.",
  },
  {
    id: "app-002",
    member_id: MEMBER_ID,
    applier_id: MEMBER_ID,
    client_id: MEMBER_ID,
    status: "interview",
    feed_job_id: -1,
    job_title: "Program Manager",
    company_name: "Northwind",
    job_url: "https://example.com/jobs/2",
    applied_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    applied_date: new Date(Date.now() - 86400000 * 3).toISOString().split("T")[0],
    duration_seconds: 380,
    job_description: "Cross-functional program delivery.",
    prep_doc: "## COMPANY SNAPSHOT\n\nPreview prep doc content.",
    prep_doc_reviewed_at: new Date().toISOString(),
  },
];

export function registerUiPreviewRoutes(app: Express) {
  console.log(
    "[community-hub] UI PREVIEW MODE — no Supabase. Set SUPABASE_URL when ready for real data.",
  );

  app.get("/api/config", (_req, res) => {
    res.json({
      previewMode: true,
      message:
        "UI preview — mock data only. Add Supabase secrets to connect a real backend.",
    });
  });

  app.get("/api/me", (_req, res) => res.json(mockMember));

  app.get("/api/members/:id/onboarding", (req, res) => {
    if (req.params.id !== MEMBER_ID) return res.status(404).json({ error: "Not found" });
    res.json(onboardingState);
  });

  app.patch("/api/members/:id/onboarding", (req, res) => {
    if (req.params.id !== MEMBER_ID) return res.status(404).json({ error: "Not found" });
    Object.assign(onboardingState, req.body);
    res.json(onboardingState);
  });

  app.patch("/api/clients/:id", (req, res) => {
    if (req.params.id !== MEMBER_ID) return res.status(403).json({ error: "Forbidden" });
    Object.assign(mockMember, req.body);
    res.json(mockMember);
  });

  app.get("/api/members/:id", (req, res) => {
    if (req.params.id !== MEMBER_ID) return res.status(404).json({ error: "Not found" });
    res.json(mockMember);
  });

  app.get("/api/clients/:id", (req, res) => {
    if (req.params.id !== MEMBER_ID) return res.status(404).json({ error: "Not found" });
    res.json(mockMember);
  });

  app.get("/api/clients/:id/documents", (_req, res) => {
    res.json([]);
  });

  app.get("/api/applier-stats/:id", (_req, res) => {
    res.json({
      dailyApps: 8,
      dailyGoal: 25,
      timeWorked: "1:24",
      avgTimePerApp: "6:45",
      projectedFinish: "1h 52m",
      weeklyApps: 42,
      weeklyEarnings: 0,
      dailyEarnings: 0,
      estimatedBasePay: 0,
      interviewRate: 12,
      jobsWaiting: 0,
      totalApps: mockApplications.length,
    });
  });

  app.get("/api/applications", (req, res) => {
    const clientId = req.query.client_id as string;
    if (clientId && clientId !== MEMBER_ID) {
      return res.status(403).json({ error: "Forbidden" });
    }
    res.json({
      data: mockApplications,
      total: mockApplications.length,
      interviews: mockApplications.filter((a) => a.status === "interview").length,
      offers: 0,
      page: 1,
      limit: 50,
    });
  });

  app.post("/api/applications/manual-linkedin", (req, res) => {
    const appRow: MockApp = {
      id: `app-${Date.now()}`,
      member_id: MEMBER_ID,
      applier_id: MEMBER_ID,
      client_id: MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      job_title: req.body.job_title || "New Role",
      company_name: req.body.company_name || "Company",
      job_url: req.body.job_url || "https://example.com",
      applied_at: new Date().toISOString(),
      applied_date: new Date().toISOString().split("T")[0],
      duration_seconds: req.body.duration_seconds || 0,
      job_description: req.body.job_description,
    };
    mockApplications.unshift(appRow);
    res.status(201).json(appRow);
  });

  app.patch("/api/applications/:id", (req, res) => {
    const idx = mockApplications.findIndex((a) => a.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: "Not found" });
    mockApplications[idx] = { ...mockApplications[idx], ...req.body };
    res.json(mockApplications[idx]);
  });

  app.post("/api/applications/:id/generate-prep", (req, res) => {
    const idx = mockApplications.findIndex((a) => a.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: "Not found" });
    mockApplications[idx].prep_doc =
      "## Preview prep doc\n\nGenerated in UI preview mode (no AI).";
    mockApplications[idx].prep_doc_reviewed_at = new Date().toISOString();
    res.json({ success: true, prep_doc: mockApplications[idx].prep_doc });
  });

  app.post("/api/job-filter", (_req, res) => {
    res.json({
      decision: "apply",
      reason: "Preview mode: job passes your criteria.",
      skip_category: "",
    });
  });

  app.post("/api/client-gpt-answer", (req, res) => {
    res.json({
      answer: `Preview answer for: "${req.body.question || "question"}"`,
    });
  });

  app.post("/api/client-gpt-answers", (req, res) => {
    const questions = (req.body.questions as string[]) || [];
    res.json({
      answers: questions.map((q) => `Preview answer for: ${q}`),
    });
  });

  app.get("/api/leaderboard", (req, res) => {
    const memberId = (req.query.applier_id as string) || MEMBER_ID;
    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 86400000);
    const entries = [
      {
        rank: 1,
        applierId: MEMBER_ID,
        name: "Alex R.",
        applicationCount: 42,
        interviews: 3,
        denials: 5,
        offers: 0,
        avgTimePerApp: "6:45",
        isCurrentUser: memberId === MEMBER_ID,
      },
      {
        rank: 2,
        applierId: "00000000-0000-4000-8000-000000000002",
        name: "Jordan M.",
        applicationCount: 38,
        interviews: 2,
        denials: 4,
        offers: 0,
        avgTimePerApp: "7:10",
        isCurrentUser: false,
      },
      {
        rank: 3,
        applierId: "00000000-0000-4000-8000-000000000003",
        name: "Sam K.",
        applicationCount: 35,
        interviews: 1,
        denials: 6,
        offers: 0,
        avgTimePerApp: "8:02",
        isCurrentUser: false,
      },
    ];
    res.json({
      currentWeek: {
        start: weekStart.toISOString(),
        end: now.toISOString(),
        entries,
      },
      lastWeek: { start: weekStart.toISOString(), end: now.toISOString(), entries },
      allTime: { start: weekStart.toISOString(), end: now.toISOString(), entries },
      currentUserRank: 1,
      teamWeek: 115,
      teamAllTime: 400,
    });
  });

  app.get("/api/my-leaderboard-rank", (_req, res) => {
    res.json({ rank: 1, totalAppliers: 12 });
  });

  app.get("/api/my-notifications", (_req, res) => res.json([]));
  app.get("/api/appliers", (_req, res) => res.json([]));
  app.get("/api/clients", (_req, res) => res.json([]));
  app.get("/api/trainees", (_req, res) => res.json([]));
}
