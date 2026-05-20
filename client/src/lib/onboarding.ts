export type OnboardingState = {
  questionnaire_completed: boolean;
  call_booked: boolean;
};

const defaultState: OnboardingState = {
  questionnaire_completed: false,
  call_booked: false,
};

function storageKey(memberId: string) {
  return `community_onboarding_${memberId}`;
}

export function loadOnboardingLocal(memberId: string): OnboardingState {
  try {
    const raw = localStorage.getItem(storageKey(memberId));
    if (!raw) return { ...defaultState };
    return { ...defaultState, ...JSON.parse(raw) };
  } catch {
    return { ...defaultState };
  }
}

export function saveOnboardingLocal(
  memberId: string,
  state: OnboardingState,
): void {
  localStorage.setItem(storageKey(memberId), JSON.stringify(state));
}

export function isHubUnlocked(state: OnboardingState): boolean {
  return state.call_booked;
}

export async function fetchOnboarding(
  memberId: string,
): Promise<OnboardingState> {
  try {
    const res = await fetch(`/api/members/${memberId}/onboarding`);
    if (res.ok) return res.json();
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
    const res = await fetch(`/api/members/${memberId}/onboarding`, {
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
