import {
  PREVIEW_MEMBER_ID,
  PREVIEW_NEWBITE_ID,
  PREVIEW_QUEST_DONE_ID,
} from "./previewMode";

export { PREVIEW_NEWBITE_ID, PREVIEW_QUEST_DONE_ID };

export const PREVIEW_ACCOUNT_STORAGE_KEY = "community_preview_account_id";

export type PreviewAccount = {
  id: string;
  label: string;
  name: string;
  email: string;
};

export const PREVIEW_ACCOUNTS: PreviewAccount[] = [
  {
    id: PREVIEW_MEMBER_ID,
    label: "Alex Rivera",
    name: "Alex Rivera",
    email: "preview@jumpseat.com",
  },
  {
    id: PREVIEW_NEWBITE_ID,
    label: "newbite",
    name: "New Bite",
    email: "newbite@jumpseat.com",
  },
  {
    id: PREVIEW_QUEST_DONE_ID,
    label: "Quest done",
    name: "Casey Post",
    email: "questdone@jumpseat.com",
  },
];

export function getStoredPreviewAccountId(): string {
  try {
    const id = localStorage.getItem(PREVIEW_ACCOUNT_STORAGE_KEY);
    if (id && PREVIEW_ACCOUNTS.some((a) => a.id === id)) return id;
  } catch {
    /* ignore */
  }
  return PREVIEW_MEMBER_ID;
}

export function setStoredPreviewAccountId(id: string): void {
  localStorage.setItem(PREVIEW_ACCOUNT_STORAGE_KEY, id);
}

/** Drop cached onboarding so preview accounts use server defaults. */
export function clearPreviewOnboardingLocalStorage(): void {
  for (const account of PREVIEW_ACCOUNTS) {
    try {
      localStorage.removeItem(`community_onboarding_${account.id}`);
    } catch {
      /* ignore */
    }
  }
}
