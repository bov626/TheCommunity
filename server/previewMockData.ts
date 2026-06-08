/** Rich seed data for UI preview mode — all tabs filled out for design review. */

import {
  createHooliApplication,
  ensureHooliApplication,
} from "./hooliPreset";
import {
  applicationEffectiveDate,
  countApplicationsInRange,
  getWeekBoundaries,
} from "./leaderboard";
import { formatLeaderboardName } from "./memberStorage";

export const PREVIEW_MEMBER_ID = "00000000-0000-4000-8000-000000000001";
export const PREVIEW_NEWBITE_ID = "00000000-0000-4000-8000-000000000002";
export const PREVIEW_QUEST_DONE_ID = "00000000-0000-4000-8000-000000000003";

/** Alex — hub unlocked with full test data. */
export const previewOnboardingState = {
  questionnaire_completed: true,
  call_booked: true,
  tour_completed: true,
};

/** newbite — fresh account, onboarding not done. */
export const previewNewbiteOnboardingState = {
  questionnaire_completed: false,
  call_booked: false,
  tour_completed: false,
};

/** Questionnaire completed — step 2 (book call) unlocked on dashboard. */
export const previewQuestDoneOnboardingState = {
  questionnaire_completed: true,
  call_booked: false,
  tour_completed: false,
};

export const previewNewbiteMember = {
  id: PREVIEW_NEWBITE_ID,
  email: "newbite@jumpseat.com",
  first_name: "New",
  last_name: "Bite",
  daily_application_target: 10,
  target_job_titles: [] as string[],
  required_skills: [] as string[],
  nice_to_have_skills: [] as string[],
  exclude_keywords: [] as string[],
  years_of_experience: null as number | null,
  seniority_levels: [] as string[],
  min_salary: null as number | null,
  job_criteria_signoff: false,
  resume_approved: false,
  cover_letter_approved: false,
  linkedin_url: null as string | null,
  status: "onboarding",
};

export const previewQuestDoneMember = {
  id: PREVIEW_QUEST_DONE_ID,
  email: "questdone@jumpseat.com",
  first_name: "Casey",
  last_name: "Post",
  daily_application_target: 10,
  target_job_titles: [] as string[],
  required_skills: [] as string[],
  nice_to_have_skills: [] as string[],
  exclude_keywords: [] as string[],
  years_of_experience: null as number | null,
  seniority_levels: [] as string[],
  min_salary: null as number | null,
  job_criteria_signoff: false,
  resume_approved: false,
  cover_letter_approved: false,
  linkedin_url: null as string | null,
  status: "onboarding",
};

/** Public sample PDFs for preview (works with react-pdf in most browsers). */
export const SAMPLE_RESUME_PDF =
  "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf";
export const SAMPLE_COVER_PDF =
  "https://pdfobject.com/pdf/sample.pdf";

export const previewMember = {
  id: PREVIEW_MEMBER_ID,
  email: "preview@jumpseat.com",
  first_name: "Alex",
  last_name: "Rivera",
  daily_application_target: 10,
  target_job_titles: [
    "Senior Product Manager",
    "Program Manager",
    "Product Operations Manager",
  ],
  required_skills: [
    "SQL",
    "Stakeholder management",
    "Roadmapping",
    "A/B testing",
  ],
  nice_to_have_skills: ["Python", "Figma", "B2B SaaS"],
  exclude_keywords: ["unpaid", "intern", "volunteer", "commission only"],
  years_of_experience: 7,
  seniority_levels: ["mid", "senior", "lead"],
  work_arrangements: ["remote", "hybrid"],
  job_work_authorization: "authorized",
  employment_types: ["full_time"],
  max_travel_percent: "25",
  exclude_clearance_jobs: true,
  holds_active_clearance: false,
  company_sizes: ["mid", "enterprise"],
  min_salary: 145000,
  job_criteria_signoff: true,
  resume_approved: true,
  cover_letter_approved: true,
  linkedin_url: "https://linkedin.com/in/alexrivera",
  status: "applying",
};

export const previewNewbiteStats = {
  dailyApps: 0,
  dailyGoal: 10,
  timeWorked: "0:00",
  avgTimePerApp: "-",
  projectedFinish: "-",
  weeklyApps: 0,
  weeklyEarnings: 0,
  dailyEarnings: 0,
  estimatedBasePay: 0,
  interviewCount: 0,
  denialCount: 0,
  interviewRate: 0,
  responseRate: 0,
  jobsWaiting: 0,
  totalApps: 0,
  streakDays: 0,
};

export const previewDocuments = [
  {
    id: "doc-resume-001",
    client_id: PREVIEW_MEMBER_ID,
    document_type: "resume",
    object_path: SAMPLE_RESUME_PDF,
    file_url: SAMPLE_RESUME_PDF,
    file_name: "Alex_Rivera_Resume_Sample.pdf",
    content_type: "application/pdf",
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: "doc-cover-001",
    client_id: PREVIEW_MEMBER_ID,
    document_type: "cover-letter",
    object_path: SAMPLE_COVER_PDF,
    file_url: SAMPLE_COVER_PDF,
    file_name: "Alex_Rivera_Cover_Letter_Sample.pdf",
    content_type: "application/pdf",
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000).toISOString();
}

function dateOnly(iso: string) {
  return iso.split("T")[0];
}

const PREP_DOC_SAMPLE = `## COMPANY SNAPSHOT
- **What they do:** B2B analytics platform for mid-market finance teams. Basically they sell dashboards and workflow automation to CFO offices.
- **Size/stage:** ~800 employees, Series D, private
- **Competitors:** Tableau, Looker, Domo

## NEWS WORTH KNOWING
**Expanded enterprise sales motion**
Hired a new CRO in Q1 and pushing upmarket — good signal they are investing in PMs who can talk to finance buyers.

## QUESTIONS TO ASK
- How does the product team partner with enterprise sales today?
- What would success look like in the first 90 days for this role?
- How do you prioritize the roadmap between retention vs new logo growth?`;

function buildApps() {
  const rows: Array<{
    id: string;
    member_id: string;
    applier_id: string;
    client_id: string;
    status: string;
    feed_job_id: number;
    feed_source: string;
    job_title: string;
    company_name: string;
    job_url: string;
    linkedin_url?: string;
    source?: string;
    applied_at: string;
    applied_date: string;
    created_at: string;
    duration_seconds: number;
    followed_up?: boolean;
    followup_method?: string | null;
    job_description?: string;
    prep_doc?: string | null;
    prep_doc_reviewed_at?: string | null;
    client_gpt_answers?: { question: string; answer: string }[] | null;
  }> = [
    {
      id: "app-001",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Senior Product Manager",
      company_name: "Acme Analytics",
      job_url: "https://example.com/jobs/acme-spm",
      linkedin_url: "https://linkedin.com/jobs/acme-spm",
      source: "LinkedIn",
      applied_at: daysAgo(0),
      applied_date: dateOnly(daysAgo(0)),
      created_at: daysAgo(0),
      duration_seconds: 512,
    },
    {
      id: "app-002",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "interview",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Program Manager, Growth",
      company_name: "Northwind Health",
      job_url: "https://example.com/jobs/northwind-pm",
      source: "LinkedIn",
      applied_at: daysAgo(2),
      applied_date: dateOnly(daysAgo(2)),
      created_at: daysAgo(2),
      duration_seconds: 398,
      job_description:
        "Own cross-functional programs across growth, marketing, and product.",
      prep_doc: PREP_DOC_SAMPLE,
      prep_doc_reviewed_at: daysAgo(1),
    },
    {
      id: "app-003",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "interview",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Product Manager",
      company_name: "Stripe",
      job_url: "https://example.com/jobs/stripe-pm",
      source: "Company site",
      applied_at: daysAgo(4),
      applied_date: dateOnly(daysAgo(4)),
      created_at: daysAgo(4),
      duration_seconds: 445,
      job_description:
        "Payments infrastructure product team. Paste the JD and hit Generate Prep when you are ready.",
    },
    {
      id: "app-004",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "rejected",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Senior PM, Platform",
      company_name: "Globex",
      job_url: "https://example.com/jobs/globex",
      source: "LinkedIn",
      applied_at: daysAgo(5),
      applied_date: dateOnly(daysAgo(5)),
      created_at: daysAgo(5),
      duration_seconds: 367,
    },
    {
      id: "app-005",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Technical Program Manager",
      company_name: "Initech",
      job_url: "https://example.com/jobs/initech-tpm",
      source: "LinkedIn",
      applied_at: daysAgo(6),
      applied_date: dateOnly(daysAgo(6)),
      created_at: daysAgo(6),
      duration_seconds: 421,
      followed_up: true,
      followup_method: "linkedin_message",
    },
    {
      id: "app-006",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Product Operations Manager",
      company_name: "Umbrella Corp",
      job_url: "https://example.com/jobs/umbrella",
      source: "LinkedIn",
      applied_at: daysAgo(7),
      applied_date: dateOnly(daysAgo(7)),
      created_at: daysAgo(7),
      duration_seconds: 390,
    },
    {
      id: "app-007",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "interview",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Head Dreamer",
      company_name: "Hooli",
      job_url: "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)",
      source: "Referral",
      applied_at: daysAgo(8),
      applied_date: dateOnly(daysAgo(8)),
      created_at: daysAgo(8),
      duration_seconds: 355,
      prep_doc: PREP_DOC_SAMPLE,
      prep_doc_reviewed_at: daysAgo(7),
    },
    {
      id: "app-008",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "PM, AI Platform",
      company_name: "OpenAI",
      job_url: "https://example.com/jobs/openai-pm",
      source: "LinkedIn",
      applied_at: daysAgo(9),
      applied_date: dateOnly(daysAgo(9)),
      created_at: daysAgo(9),
      duration_seconds: 402,
      client_gpt_answers: [
        {
          question: "Why are you interested in this role?",
          answer:
            "I have shipped ML-adjacent features and want to work on platform-scale product problems.",
        },
      ],
    },
    {
      id: "app-009",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "rejected",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Senior Product Manager",
      company_name: "Soylent",
      job_url: "https://example.com/jobs/soylent",
      source: "LinkedIn",
      applied_at: daysAgo(10),
      applied_date: dateOnly(daysAgo(10)),
      created_at: daysAgo(10),
      duration_seconds: 318,
    },
    {
      id: "app-010",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Product Manager II",
      company_name: "Airbnb",
      job_url: "https://example.com/jobs/airbnb",
      source: "LinkedIn",
      applied_at: daysAgo(11),
      applied_date: dateOnly(daysAgo(11)),
      created_at: daysAgo(11),
      duration_seconds: 376,
    },
    {
      id: "app-011",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Group Product Manager",
      company_name: "Shopify",
      job_url: "https://example.com/jobs/shopify",
      source: "LinkedIn",
      applied_at: daysAgo(12),
      applied_date: dateOnly(daysAgo(12)),
      created_at: daysAgo(12),
      duration_seconds: 410,
    },
    {
      id: "app-012",
      member_id: PREVIEW_MEMBER_ID,
      applier_id: PREVIEW_MEMBER_ID,
      client_id: PREVIEW_MEMBER_ID,
      status: "applied",
      feed_job_id: -1,
      feed_source: "manual",
      job_title: "Principal Product Manager",
      company_name: "Figma",
      job_url: "https://example.com/jobs/figma",
      source: "Company site",
      applied_at: daysAgo(13),
      applied_date: dateOnly(daysAgo(13)),
      created_at: daysAgo(13),
      duration_seconds: 432,
    },
  ];
  return rows;
}

export type PreviewApplication = ReturnType<typeof buildApps>[number];

export const createHooliPreset = createHooliApplication;
export const ensureHooliPreset = ensureHooliApplication;

export const previewApplications = buildApps();

function calcRates(apps: PreviewApplication[]) {
  const total = apps.length || 1;
  const interviews = apps.filter(
    (a) => a.status?.toLowerCase() === "interview",
  ).length;
  const denials = apps.filter(
    (a) => a.status?.toLowerCase() === "rejected",
  ).length;
  return {
    interviewRate: Math.round((interviews / total) * 100),
    responseRate: Math.round(((interviews + denials) / total) * 100),
    denials,
    interviews,
  };
}

const rates = calcRates(previewApplications);

export const previewStats = {
  dailyApps: 18,
  dailyGoal: 10,
  timeWorked: "2:14",
  avgTimePerApp: "6:42",
  projectedFinish: "47m",
  weeklyApps: 127,
  weeklyEarnings: 0,
  dailyEarnings: 0,
  estimatedBasePay: 0,
  interviewCount: rates.interviews,
  denialCount: rates.denials,
  interviewRate: rates.interviewRate,
  responseRate: rates.responseRate,
  jobsWaiting: 0,
  totalApps: previewApplications.length,
  streakDays: 2,
};

export function buildLeaderboardEntries(
  currentMemberId: string,
  memberApps: PreviewApplication[] = [],
  memberProfile?: { first_name?: string; last_name?: string },
) {
  const { start: weekStart, end: weekEnd } = getWeekBoundaries("current");
  const realWeekCount = countApplicationsInRange(
    memberApps,
    weekStart,
    weekEnd,
  );
  const realInterviews = memberApps.filter(
    (a) => a.status?.toLowerCase() === "interview",
  ).length;
  const realDenials = memberApps.filter(
    (a) => a.status?.toLowerCase() === "rejected",
  ).length;

  const peers = [
    { name: "Alex R.", id: PREVIEW_MEMBER_ID, apps: 127, interviews: 8, denials: 14, offers: 1, avg: "6:42" },
    { name: "Jordan M.", id: "00000000-0000-4000-8000-000000000002", apps: 118, interviews: 6, denials: 12, offers: 0, avg: "7:05" },
    { name: "Sam K.", id: "00000000-0000-4000-8000-000000000099", apps: 104, interviews: 5, denials: 11, offers: 0, avg: "7:28" },
    { name: "Taylor B.", id: "00000000-0000-4000-8000-000000000004", apps: 98, interviews: 4, denials: 9, offers: 0, avg: "8:01" },
    { name: "Riley P.", id: "00000000-0000-4000-8000-000000000005", apps: 91, interviews: 3, denials: 10, offers: 0, avg: "8:15" },
    { name: "Casey L.", id: "00000000-0000-4000-8000-000000000006", apps: 86, interviews: 4, denials: 8, offers: 0, avg: "7:55" },
    { name: "Morgan D.", id: "00000000-0000-4000-8000-000000000007", apps: 79, interviews: 2, denials: 7, offers: 0, avg: "9:02" },
    { name: "Jamie F.", id: "00000000-0000-4000-8000-000000000008", apps: 72, interviews: 2, denials: 6, offers: 0, avg: "9:18" },
  ];

  let entries = peers.map((p) => {
    const isCurrentUser = p.id === currentMemberId;
    return {
      applierId: p.id,
      name: p.name,
      applicationCount: isCurrentUser
        ? Math.max(p.apps, realWeekCount)
        : p.apps,
      interviews: isCurrentUser ? Math.max(p.interviews, realInterviews) : p.interviews,
      denials: isCurrentUser ? Math.max(p.denials, realDenials) : p.denials,
      offers: p.offers,
      avgTimePerApp: p.avg,
      isCurrentUser,
      earliestApp: null as Date | null,
    };
  });

  if (!entries.some((e) => e.isCurrentUser)) {
    const totalDuration = memberApps.reduce(
      (sum, a) => sum + (a.duration_seconds || 0),
      0,
    );
    const avgSeconds =
      memberApps.length > 0
        ? Math.round(totalDuration / memberApps.length)
        : 0;
    const avgTimePerApp =
      memberApps.length > 0
        ? `${Math.floor(avgSeconds / 60)}:${(avgSeconds % 60).toString().padStart(2, "0")}`
        : "-";
    entries.push({
      applierId: currentMemberId,
      name: memberProfile
        ? formatLeaderboardName(
            memberProfile.first_name ?? "You",
            memberProfile.last_name ?? "",
          )
        : "You",
      applicationCount: realWeekCount,
      interviews: realInterviews,
      denials: realDenials,
      offers: 0,
      avgTimePerApp,
      isCurrentUser: true,
      earliestApp: memberApps.reduce<Date | null>((earliest, a) => {
        const d = applicationEffectiveDate(a);
        if (!earliest || d < earliest) return d;
        return earliest;
      }, null),
    });
  }

  entries = entries.filter(
    (e) => e.applicationCount > 0 || e.isCurrentUser,
  );

  entries.sort((a, b) => {
    if (b.applicationCount !== a.applicationCount)
      return b.applicationCount - a.applicationCount;
    if (b.interviews !== a.interviews) return b.interviews - a.interviews;
    if (a.earliestApp && b.earliestApp)
      return a.earliestApp.getTime() - b.earliestApp.getTime();
    return 0;
  });

  return entries.map((entry, index) => ({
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
