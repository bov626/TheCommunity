import { isSupabaseConfigured } from "./supabase";

let cached: boolean | null = null;

export function clearUiPreviewModeCache(): void {
  cached = null;
}

export const PREVIEW_MEMBER_ID = "00000000-0000-4000-8000-000000000001";
export const PREVIEW_NEWBITE_ID = "00000000-0000-4000-8000-000000000002";
/** Questionnaire done — onboarding checklist with step 2 unlocked. */
export const PREVIEW_QUEST_DONE_ID = "00000000-0000-4000-8000-000000000003";

/** Default onboarding for Alex in preview. */
export const PREVIEW_ONBOARDING_DEFAULT = {
  questionnaire_completed: true,
  call_booked: true,
  tour_completed: true,
};

export const PREVIEW_NEWBITE_ONBOARDING_DEFAULT = {
  questionnaire_completed: false,
  call_booked: false,
  tour_completed: false,
};

export const PREVIEW_QUEST_DONE_ONBOARDING_DEFAULT = {
  questionnaire_completed: true,
  call_booked: true,
  tour_completed: false,
};

export const PREVIEW_USER = {
  id: PREVIEW_MEMBER_ID,
  email: "preview@jumpseat.com",
  firstName: "Alex",
  lastName: "Rivera",
  profileImageUrl: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

export async function isUiPreviewMode(): Promise<boolean> {
  if (cached !== null) return cached;
  try {
    const res = await fetch("/api/config");
    if (!res.ok) {
      cached = !isSupabaseConfigured;
      return cached;
    }
    const data = await res.json();
    cached = Boolean(data.previewMode);
    return cached;
  } catch {
    cached = !isSupabaseConfigured;
    return cached;
  }
}
