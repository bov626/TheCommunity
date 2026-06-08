import { TOUR_INDEED_JOBS, TOUR_INDEED_JOB_INDEX } from "@/lib/tour-indeed-jobs";
import type { JobFilterResult, ResumeTailorSectionsResponse } from "@/lib/api";

/** Mock filter “thinking” time during the applications tour */
export const TOUR_FILTER_DURATION_MS = 1000;

/** Mock resume tailor delay during the applications tour */
export const TOUR_TAILOR_DURATION_MS = 2500;

/** Sample JD copied during the applications tour (Hooli Head Dreamer). */
export const TOUR_MOCK_JOB_DESCRIPTION =
  TOUR_INDEED_JOBS[TOUR_INDEED_JOB_INDEX].description;

export const TOUR_MOCK_FILTER_RESULT: JobFilterResult = {
  decision: "CONTINUE",
  match_strength: "strong",
  job_title: "Head Dreamer",
  company: "Hooli",
  reason:
    "Strong match — visionary role aligns with your criteria. Apply before everyone else does.",
  skip_category: "",
};

/** Static tailor output for the applications tour — no API call. */
export const TOUR_MOCK_TAILOR_RESULT: ResumeTailorSectionsResponse = {
  coverage_percent: 72,
  missing_keywords: ["vision pipeline", "TPS tracker"],
  role_label: "Head Dreamer at Hooli",
  summary: {
    before:
      "Product-focused professional with experience shipping cross-functional initiatives and aligning stakeholders.",
    after:
      "Vision-driven leader with proven experience building innovation pipelines, leading synergy sessions, and scaling dream-state initiatives across enterprise orgs.",
    added: ["Vision-driven", "innovation pipelines", "dream-state"],
    removed: ["Product-focused"],
    note: "Leans into the visionary language this Hooli role expects.",
  },
  skill_lines: [
    {
      label: "Core skills",
      before:
        "Product strategy, roadmap planning, stakeholder management, executive communication",
      after:
        "Vision synthesis, cross-functional synergy, TPS initiative tracking, whiteboard facilitation, executive communication",
      added: ["Vision synthesis", "TPS initiative tracking", "whiteboard facilitation"],
      removed: ["roadmap planning"],
    },
  ],
};
