/** Action IDs for click-gated hub tour steps (sidebar + in-page). */
export const HUB_TOUR_ACTIONS = {
  NAV_DASHBOARD: "nav-dashboard",
  NAV_JOB_CRITERIA: "nav-job-criteria",
  NAV_DOCUMENTS: "nav-documents",
  NAV_APPLICATIONS: "nav-applications",
  NAV_INTERVIEWS: "nav-interviews",
  NAV_LEADERBOARD: "nav-leaderboard",
  SWITCH_JOB_BOARD: "switch-job-board",
  SWITCH_TO_APP: "switch-to-app",
  CLICK_TOUR_JOB: "click-tour-job",
  COPY_TOUR_JD: "copy-tour-jd",
  PASTE_TOUR_JD: "paste-tour-jd",
  RUN_TOUR_FILTER: "run-tour-filter",
  WIZARD_CLIENTGPT: "wizard-clientgpt",
  WIZARD_TAILOR_NEXT: "wizard-tailor-next",
  WIZARD_NO_QUESTIONS_NEXT: "wizard-no-questions-next",
  TOUR_SUBMIT_APP: "tour-submit-app",
  SWITCH_MY_APPLICATIONS: "switch-my-applications",
  MARK_HOOLI_INTERVIEW: "mark-hooli-interview",
  OPEN_PREP_DIALOG: "open-prep-dialog",
  RUN_PREP_GENERATE: "run-prep-generate",
  CLOSE_PREP_DIALOG: "close-prep-dialog",
  ENTER_EXPERIENCE: "enter-experience",
  OPEN_DAILY_GOAL: "open-daily-goal",
  OPEN_METRICS: "open-metrics",
} as const;

export type HubTourActionId =
  (typeof HUB_TOUR_ACTIONS)[keyof typeof HUB_TOUR_ACTIONS];
