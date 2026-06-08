import { HUB_TOUR_STEPS } from "@/lib/hub-tour-steps";
import { HUB_TOUR_ACTIONS as A } from "@/lib/hub-tour-actions";
import type { TourStep } from "@/hooks/use-tour";

/** Selectors that may receive clicks while the hub tour is running. */
const TOOLTIP_SELECTORS = [
  '[data-testid="tour-tooltip"]',
  ".react-joyride__floater",
  '[class*="react-joyride__floater"]',
];

function navTargetForAction(action: string): string | null {
  const map: Record<string, string> = {
    [A.NAV_DASHBOARD]: "#tour-nav-dashboard",
    [A.NAV_JOB_CRITERIA]: "#tour-nav-job-criteria",
    [A.NAV_DOCUMENTS]: "#tour-nav-documents",
    [A.NAV_APPLICATIONS]: "#tour-nav-applications",
    [A.NAV_INTERVIEWS]: "#tour-nav-interviews",
    [A.NAV_LEADERBOARD]: "#tour-nav-leaderboard",
  };
  return map[action] ?? null;
}

function actionClickSelectors(step: TourStep): string[] {
  switch (step.actionRequired) {
    case A.SWITCH_JOB_BOARD:
      return ["#tour-view-board-btn"];
    case A.SWITCH_TO_APP:
      return ["#tour-view-app-btn"];
    case A.CLICK_TOUR_JOB:
      return ["#indeed-job-2"];
    case A.COPY_TOUR_JD:
      return ["#indeed-copy-btn"];
    case A.RUN_TOUR_FILTER:
      return [
        "#tour-filter-jd",
        "#tour-filter-btn",
        "#tour-filter-btn-footer",
      ];
    case A.WIZARD_CLIENTGPT:
      return ["#tour-wizard-next"];
    case A.WIZARD_TAILOR_NEXT:
      return ["#tour-wizard-tailor-next", "#tour-tailor-panel"];
    case A.WIZARD_NO_QUESTIONS_NEXT:
      return ["#tour-wizard-panel", "#tour-wizard-clientgpt-next"];
    case A.TOUR_SUBMIT_APP:
      return ["#tour-submit-application"];
    case A.SWITCH_MY_APPLICATIONS:
      return ["#tour-my-applications-tab"];
    case A.MARK_HOOLI_INTERVIEW:
      return [
        "#tour-hooli-status-btn",
        '[role="menu"][data-state="open"] [role="menuitem"]',
      ];
    case A.OPEN_PREP_DIALOG:
      return ["#tour-generate-prep"];
    case A.RUN_PREP_GENERATE:
      return ["#tour-prep-generate-btn"];
    case A.CLOSE_PREP_DIALOG:
      return ["#tour-prep-dialog-close"];
    case A.ENTER_EXPERIENCE:
      return ["#tour-enter-experience"];
    case A.OPEN_DAILY_GOAL:
      return ["#tour-dashboard-daily"];
    default:
      return [];
  }
}

/** Elements the user may interact with on the current tour step. */
export function getTourAllowedClickSelectors(stepIndex: number): string[] {
  const step = HUB_TOUR_STEPS[stepIndex];
  if (!step) return [...TOOLTIP_SELECTORS];

  const allowed = [...TOOLTIP_SELECTORS];

  if (step.noHighlight) return allowed;

  if (step.isTransition && step.actionRequired) {
    const nav = navTargetForAction(step.actionRequired);
    if (nav) allowed.push(nav);
    else allowed.push(...actionClickSelectors(step));
    return allowed;
  }

  if (step.actionRequired) {
    allowed.push(...actionClickSelectors(step));
    return allowed;
  }

  return allowed;
}

export function isTourClickAllowed(
  target: EventTarget | null,
  selectors: string[],
): boolean {
  if (!(target instanceof Element)) return false;
  return selectors.some((selector) => {
    try {
      return target.closest(selector) !== null;
    } catch {
      return false;
    }
  });
}

const BLOCKED_EVENTS = [
  "click",
  "mousedown",
  "mouseup",
  "pointerdown",
  "touchstart",
] as const;

export function syncTourClickableMarkers(selectors: string[]): void {
  document
    .querySelectorAll("[data-hub-tour-clickable]")
    .forEach((el) => el.removeAttribute("data-hub-tour-clickable"));

  for (const selector of selectors) {
    if (
      selector.includes("tour-tooltip") ||
      selector.includes("joyride") ||
      selector.includes("floater")
    ) {
      continue;
    }
    document.querySelectorAll(selector).forEach((el) => {
      el.setAttribute("data-hub-tour-clickable", "");
    });
  }
}

export function attachTourClickGuard(
  enabled: boolean,
  stepIndex: number,
): () => void {
  if (!enabled) {
    document
      .querySelectorAll("[data-hub-tour-clickable]")
      .forEach((el) => el.removeAttribute("data-hub-tour-clickable"));
    return () => {};
  }

  const selectors = getTourAllowedClickSelectors(stepIndex);
  syncTourClickableMarkers(selectors);

  const block = (event: Event) => {
    if (isTourClickAllowed(event.target, selectors)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };

  for (const name of BLOCKED_EVENTS) {
    document.addEventListener(name, block, true);
  }

  return () => {
    for (const name of BLOCKED_EVENTS) {
      document.removeEventListener(name, block, true);
    }
    document
      .querySelectorAll("[data-hub-tour-clickable]")
      .forEach((el) => el.removeAttribute("data-hub-tour-clickable"));
  };
}
