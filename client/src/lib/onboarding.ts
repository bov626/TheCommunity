import {
  isUiPreviewMode,
  PREVIEW_ONBOARDING_DEFAULT,
  PREVIEW_NEWBITE_ONBOARDING_DEFAULT,
  PREVIEW_QUEST_DONE_ONBOARDING_DEFAULT,
  PREVIEW_NEWBITE_ID,
  PREVIEW_QUEST_DONE_ID,
} from "./previewMode";
import { apiFetch } from "./api";

function previewOnboardingDefaults(memberId: string) {
  if (memberId === PREVIEW_NEWBITE_ID) return { ...PREVIEW_NEWBITE_ONBOARDING_DEFAULT };
  if (memberId === PREVIEW_QUEST_DONE_ID) return { ...PREVIEW_QUEST_DONE_ONBOARDING_DEFAULT };
  return { ...PREVIEW_ONBOARDING_DEFAULT };
}

export type OnboardingState = {
  questionnaire_completed: boolean;
  call_booked: boolean;
  tour_completed: boolean;
};

const defaultState: OnboardingState = {
  questionnaire_completed: false,
  call_booked: false,
  tour_completed: false,
};

function storageKey(memberId: string) {
  return `community_onboarding_${memberId}`;
}

export function loadOnboardingLocal(
  memberId: string,
  previewDefaults?: OnboardingState,
): OnboardingState {
  try {
    const raw = localStorage.getItem(storageKey(memberId));
    if (!raw) {
      return previewDefaults ? { ...previewDefaults } : { ...defaultState };
    }
    return { ...defaultState, ...JSON.parse(raw) };
  } catch {
    return previewDefaults ? { ...previewDefaults } : { ...defaultState };
  }
}

export function saveOnboardingLocal(
  memberId: string,
  state: OnboardingState,
): void {
  localStorage.setItem(storageKey(memberId), JSON.stringify(state));
}

export function isHubUnlocked(state: OnboardingState): boolean {
  return state.tour_completed;
}

export function clearOnboardingLocal(memberId: string): void {
  try {
    localStorage.removeItem(storageKey(memberId));
  } catch {
    /* ignore */
  }
}

export async function fetchOnboarding(
  memberId: string,
): Promise<OnboardingState> {
  const preview = await isUiPreviewMode();

  if (preview) {
    try {
      const res = await apiFetch(`/api/members/${memberId}/onboarding`);
      if (res.ok) {
        const data: OnboardingState = {
          ...defaultState,
          ...((await res.json()) as Partial<OnboardingState>),
        };
        saveOnboardingLocal(memberId, data);
        return data;
      }
    } catch {
      /* use preview defaults */
    }
    const seeded = previewOnboardingDefaults(memberId);
    saveOnboardingLocal(memberId, seeded);
    return seeded;
  }

  try {
    const res = await apiFetch(`/api/members/${memberId}/onboarding`);
    if (res.ok) return { ...defaultState, ...((await res.json()) as Partial<OnboardingState>) };
  } catch {
    /* use local */
  }
  return loadOnboardingLocal(memberId);
}

export async function updateOnboarding(
  memberId: string,
  patch: Partial<OnboardingState>,
): Promise<OnboardingState> {
  const current = await fetchOnboarding(memberId);
  const next = { ...current, ...patch };
  saveOnboardingLocal(memberId, next);
  try {
    const res = await apiFetch(`/api/members/${memberId}/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) return res.json();
  } catch {
    /* local only */
  }
  return next;
}
