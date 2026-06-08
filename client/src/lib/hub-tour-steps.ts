import type { TourStep, TourSection } from "@/hooks/use-tour";
import { HUB_TOUR_ACTIONS as A } from "@/lib/hub-tour-actions";

/**
 * Hub tour — nav clicks count as steps. Applications block uses Academy App/Job Board toggle.
 * Progress in the tooltip is per `section`, not global step count.
 */
export const HUB_TOUR_STEPS: TourStep[] = [
  {
    section: "dashboard",
    route: "/",
    target: "#tour-dashboard-page",
    content: "Welcome to the Lab.",
    placement: "center",
    noHighlight: true,
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-dashboard-daily",
    title: "Daily Performance",
    content:
      'Your goal is to apply everyday.\n\n"Consistency breeds interviews." -Winston Churchill',
    placement: "bottom",
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-dashboard-daily",
    title: "Daily Performance",
    content: "Click to open your daily goal settings.",
    placement: "bottom",
    spotlightPadding: 8,
    actionRequired: A.OPEN_DAILY_GOAL,
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-daily-goal-speed-run",
    title: "Speed run",
    content:
      "Once you hit one week of consistent applies you can change the daily goal.",
    placement: "top",
    spotlightPadding: 8,
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-dashboard-week",
    title: "Applications Overview",
    content:
      "This gives you an idea of how you are doing. We'll talk more about the stats later.",
    placement: "top",
  },
  {
    section: "job-criteria",
    route: "/",
    target: "#tour-nav-job-criteria",
    content: "",
    placement: "right",
    actionRequired: A.NAV_JOB_CRITERIA,
    isTransition: true,
  },
  {
    section: "job-criteria",
    route: "/job-criteria",
    target: "#tour-criteria-header",
    title: "Job Criteria",
    content: "Here you will enter the jobs we are searching for.",
    placement: "bottom",
    scrollTo: "#tour-criteria-header",
  },
  {
    section: "job-criteria",
    route: "/job-criteria",
    target: "#tour-criteria-header",
    title: "Search preferences",
    content:
      "Our filter runs directly against this and your resume, so take your time.",
    placement: "bottom",
    scrollTo: "#tour-criteria-header",
  },
  {
    section: "job-criteria",
    route: "/job-criteria",
    target: "#tour-criteria-linkedin-search",
    title: "LinkedIn search",
    content:
      "When you've filled out everything, click this button and it will give you a perfect linkedin search",
    placement: "bottom",
  },
  {
    section: "documents",
    route: "/job-criteria",
    target: "#tour-nav-documents",
    content: "",
    placement: "right",
    actionRequired: A.NAV_DOCUMENTS,
    isTransition: true,
  },
  {
    section: "documents",
    route: "/documents",
    target: "#tour-documents-page",
    title: "Documents",
    content:
      "Never lose a document again. Your resume and cover letter live here from now on.",
    placement: "top",
  },
  {
    section: "documents",
    route: "/documents",
    target: "#tour-documents-upload",
    title: "Upload",
    content: "Upload your resume here once it is ready.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/documents",
    target: "#tour-nav-applications",
    content: "",
    placement: "right",
    actionRequired: A.NAV_APPLICATIONS,
    isTransition: true,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-applications-main",
    title: "Applications",
    content:
      "You will spend most of your time here. Let's walk through submitting an application.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-view-toggle",
    title: "Two screens",
    content:
      "Generally when applying, two screens is better than one. This will simulate using two screens.",
    placement: "top",
    spotlightPadding: 4,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-view-board-btn",
    content: "",
    placement: "top",
    actionRequired: A.SWITCH_JOB_BOARD,
    isTransition: true,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#indeed-board-panel",
    title: "Finding Jobs",
    content:
      "We'll give you a search query to use to find jobs. For now, let's look at the ones we found on Indeed.",
    placement: "bottom",
    spotlightPadding: 8,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#indeed-job-2",
    title: "Browse Listings",
    content: "Lets check out this promising role",
    placement: "top",
    actionRequired: A.CLICK_TOUR_JOB,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#indeed-copy-btn",
    title: "Job Description",
    content: 'Click "Copy Job Description" at the top of the posting.',
    placement: "bottom",
    spotlightPadding: 8,
    actionRequired: A.COPY_TOUR_JD,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-view-app-btn",
    title: "Back to Lab",
    content:
      "Switch to Lab so you can paste the job description you copied.",
    placement: "top",
    actionRequired: A.SWITCH_TO_APP,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-filter-jd",
    title: "Paste & Filter",
    content:
      "Press Ctrl+V (Cmd+V on Mac) to paste, then click Filter.",
    placement: "top",
    actionRequired: A.RUN_TOUR_FILTER,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-filter-result",
    title: "Filter result",
    content:
      "This tells you whether to apply based on your criteria.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-wizard-next",
    title: "Next step",
    content: "Nice, click Next to continue.",
    placement: "top",
    actionRequired: A.WIZARD_CLIENTGPT,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-tailor-panel",
    title: "Tailor resume",
    content:
      "Quick ATS-aligned edits to your summary and skills for this job before you apply.",
    placement: "top",
    spotlightPadding: 8,
    actionRequired: A.WIZARD_TAILOR_NEXT,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-clientgpt-panel",
    title: "ClientGPT",
    content:
      "When a job has application questions, ClientGPT helps answer them. Add a question and it drafts a response for you.",
    placement: "top",
    spotlightPadding: 8,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-wizard-clientgpt-next",
    title: "No questions",
    content:
      "There are no questions here. Hit Next in the wizard below to continue.",
    placement: "top",
    actionRequired: A.WIZARD_NO_QUESTIONS_NEXT,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-add-job-fields",
    title: "Log the job",
    content:
      "For logging purposes we need to know the company, job title and where to access the job.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-add-job-fields",
    title: "Auto-filled",
    content: "Sometimes they will be automatically entered, like here.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-submit-application",
    title: "Ship it",
    content: "Thats a Wrap. Click Add.",
    placement: "top",
    actionRequired: A.TOUR_SUBMIT_APP,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-my-applications-tab",
    title: "Your application",
    content: "Now lets see that application.",
    placement: "bottom",
    actionRequired: A.SWITCH_MY_APPLICATIONS,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-applied-list",
    title: "Applications",
    content: "Here is the application you just submitted.",
    placement: "top",
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-gmail-notification",
    title: "Look",
    content: "They want to interview",
    placement: "left",
    spotlightPadding: 8,
  },
  {
    section: "applications",
    route: "/applications",
    target: "#tour-hooli-status-btn",
    title: "Update status",
    content: "Click status, then Interview.",
    placement: "top",
    actionRequired: A.MARK_HOOLI_INTERVIEW,
  },
  {
    section: "interviews",
    route: "/applications",
    target: "#tour-nav-interviews",
    title: "Interviews",
    content: "Open Interviews in the sidebar.",
    placement: "right",
    actionRequired: A.NAV_INTERVIEWS,
    isTransition: true,
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-interview-prep",
    title: "Interview Prep",
    content:
      "All applications marked as Interviews show here. Generate prep before each call.",
    placement: "bottom",
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-generate-prep",
    title: "Generate prep",
    content: "Click Generate prep to open the prep builder.",
    placement: "left",
    actionRequired: A.OPEN_PREP_DIALOG,
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-prep-jd",
    title: "Job description",
    content: "The job description is automatically pulled from the application.",
    placement: "right",
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-prep-generate-btn",
    title: "Generate",
    content: "Click Generate prep to build your interview brief.",
    placement: "right",
    actionRequired: A.RUN_PREP_GENERATE,
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-prep-doc-review",
    title: "Prep document",
    content: "Review this before an interview.",
    placement: "right",
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-prep-dialog-close",
    title: "More options",
    content:
      "You can also download it as a PDF or regenerate if somethings not right. For now lets close out.",
    placement: "left",
  },
  {
    section: "interviews",
    route: "/interviews",
    target: "#tour-prep-dialog-close",
    content: "",
    placement: "left",
    actionRequired: A.CLOSE_PREP_DIALOG,
    isTransition: true,
  },
  {
    section: "leaderboard",
    route: "/interviews",
    target: "#tour-nav-leaderboard",
    content: "",
    placement: "right",
    actionRequired: A.NAV_LEADERBOARD,
    isTransition: true,
  },
  {
    section: "leaderboard",
    route: "/leaderboard",
    target: "#tour-leaderboard-page",
    title: "Leaderboard",
    content: "Here you can see who's crushing it.",
    placement: "bottom",
  },
  {
    section: "leaderboard",
    route: "/leaderboard",
    target: "#tour-leaderboard-bonus",
    title: "Weekly bonus",
    content:
      "#1 each week gets a bonus. Rankings reset Sunday at 10PM EST.",
    placement: "bottom",
  },
  {
    section: "dashboard",
    route: "/leaderboard",
    target: "#tour-nav-dashboard",
    title: "Dashboard",
    content: "Head back to the dashboard.",
    placement: "right",
    actionRequired: A.NAV_DASHBOARD,
    isTransition: true,
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-onboarding-finish",
    title: "You are in",
    content: "All done, momma's happy.",
    placement: "top",
  },
  {
    section: "dashboard",
    route: "/",
    target: "#tour-enter-experience",
    title: "All done.",
    content: "Lets start for real now.",
    placement: "top",
    actionRequired: A.ENTER_EXPERIENCE,
  },
];

export function tourStepIndex(
  predicate: (step: TourStep, index: number) => boolean,
): number {
  return HUB_TOUR_STEPS.findIndex(predicate);
}

const sectionStepIndices = new Map<TourSection, number[]>();

function getSectionIndices(section: TourSection): number[] {
  let cached = sectionStepIndices.get(section);
  if (!cached) {
    cached = HUB_TOUR_STEPS.map((s, i) => (s.section === section ? i : -1)).filter(
      (i) => i >= 0,
    );
    sectionStepIndices.set(section, cached);
  }
  return cached;
}

/** 1-based position within the current section (e.g. 2 of 3 on dashboard). */
export function getTourSectionProgress(stepIndex: number): {
  section: TourSection;
  position: number;
  total: number;
} {
  const step = HUB_TOUR_STEPS[stepIndex];
  const section = step?.section ?? "dashboard";
  const countable = getSectionIndices(section).filter((i) => {
    const s = HUB_TOUR_STEPS[i];
    return !s?.isTransition && !s?.actionRequired;
  });
  const total = countable.length || 1;
  let position = countable.indexOf(stepIndex) + 1;
  if (position <= 0) {
    const completed = countable.filter((i) => i < stepIndex).length;
    position = Math.min(completed + 1, total);
  }
  return { section, position: Math.max(1, position), total };
}
