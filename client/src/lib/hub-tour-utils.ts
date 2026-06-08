import type { TourSection } from "@/hooks/use-tour";
import { HUB_TOUR_STEPS, tourStepIndex } from "@/lib/hub-tour-steps";
import { HUB_TOUR_ACTIONS } from "@/lib/hub-tour-actions";

const HREF_TO_TOUR_SECTION: Record<string, TourSection> = {
  "/": "dashboard",
  "/job-criteria": "job-criteria",
  "/documents": "documents",
  "/applications": "applications",
  "/interviews": "interviews",
  "/leaderboard": "leaderboard",
  "/roadmap": "leaderboard",
};

export const TOUR_STEP_APPLICATIONS_INTRO = tourStepIndex(
  (s) => s.target === "#tour-applications-main" && s.title === "Applications",
);
export const TOUR_STEP_APPLICATIONS_LIST = tourStepIndex(
  (s) => s.target === "#tour-applied-list",
);
export const TOUR_STEP_GMAIL_LOOK = tourStepIndex(
  (s) => s.target === "#tour-gmail-notification",
);
export const TOUR_STEP_TOUR_WORKSPACE = tourStepIndex(
  (s) => s.section === "applications" && s.title === "Two screens",
);

const NAV_ACTION_BY_HREF: Record<string, string> = {
  "/": HUB_TOUR_ACTIONS.NAV_DASHBOARD,
  "/job-criteria": HUB_TOUR_ACTIONS.NAV_JOB_CRITERIA,
  "/documents": HUB_TOUR_ACTIONS.NAV_DOCUMENTS,
  "/applications": HUB_TOUR_ACTIONS.NAV_APPLICATIONS,
  "/interviews": HUB_TOUR_ACTIONS.NAV_INTERVIEWS,
  "/leaderboard": HUB_TOUR_ACTIONS.NAV_LEADERBOARD,
};

export function getTourStepRoute(stepIndex: number): string {
  return HUB_TOUR_STEPS[stepIndex]?.route ?? "/";
}

export function getNavActionForHref(href: string): string | null {
  return NAV_ACTION_BY_HREF[href] ?? null;
}

export function isTourInteractionLocked(
  tourActive: boolean,
  tour: { isRunning: boolean } | null | undefined,
): boolean {
  return tourActive && (tour?.isRunning ?? false);
}

export function getFirstTourStepIndexForSection(section: TourSection): number {
  const idx = HUB_TOUR_STEPS.findIndex((s) => s.section === section);
  return idx === -1 ? HUB_TOUR_STEPS.length : idx;
}

/** Sidebar section has been reached in the tour — show without lock (may still be non-clickable). */
export function isNavUnlockedDuringTour(
  href: string,
  tourStepIndex: number,
): boolean {
  const section = HREF_TO_TOUR_SECTION[href];
  if (!section) return false;
  return tourStepIndex >= getFirstTourStepIndexForSection(section);
}

export function isNavClickableDuringTour(
  href: string,
  tourStepIndex: number,
): boolean {
  const step = HUB_TOUR_STEPS[tourStepIndex];
  if (!step?.actionRequired) return false;
  return getNavActionForHref(href) === step.actionRequired;
}

export function isNavAllowedDuringTour(
  href: string,
  tourStepIndex: number,
): boolean {
  return isNavClickableDuringTour(href, tourStepIndex);
}

export function isRouteAllowedDuringTour(
  pathname: string,
  tourStepIndex: number,
): boolean {
  return pathname === getTourStepRoute(tourStepIndex);
}

export function waitForTourTarget(
  selector: string,
  timeoutMs = 10000,
): Promise<boolean> {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (document.querySelector(selector)) {
        resolve(true);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        resolve(false);
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

export function getTourStepTarget(stepIndex: number): string | null {
  const target = HUB_TOUR_STEPS[stepIndex]?.target;
  return typeof target === "string" ? target : null;
}

const TOUR_STEP_INTERVIEWS_NAV = tourStepIndex(
  (s) => s.actionRequired === HUB_TOUR_ACTIONS.NAV_INTERVIEWS,
);

/** Gmail banner on applications tour — mount one step early so Joyride finds the target. */
export function shouldShowTourGmailBanner(stepIndex: number): boolean {
  if (stepIndex < 0) return false;
  return (
    stepIndex >= TOUR_STEP_GMAIL_LOOK - 1 &&
    stepIndex < TOUR_STEP_INTERVIEWS_NAV
  );
}

