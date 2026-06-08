import type { JobFilterResult } from "@/lib/api";

export type ApplicationDraft = {
  version: 1;
  updatedAt: string;
  memberView?: "add" | "all";
  filterJD: string;
  filterResult: JobFilterResult | null;
  filterStartedAt: number | null;
  step: 1 | 2 | 3 | 4;
  manualEntry: { job_title: string; company_name: string; job_url: string };
  gptQuestions: string[];
  gptAnswers: string[];
};

const EMPTY_MANUAL = { job_title: "", company_name: "", job_url: "" };

export function applicationDraftKey(clientId: string): string {
  return `community_apply_draft_${clientId}`;
}

export function emptyApplicationDraft(): ApplicationDraft {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    memberView: "add",
    filterJD: "",
    filterResult: null,
    filterStartedAt: null,
    step: 1,
    manualEntry: { ...EMPTY_MANUAL },
    gptQuestions: [""],
    gptAnswers: [],
  };
}

export function hasApplicationDraftContent(draft: ApplicationDraft): boolean {
  return Boolean(
    draft.filterJD.trim() ||
      draft.filterResult ||
      draft.step > 1 ||
      draft.manualEntry.job_title.trim() ||
      draft.manualEntry.company_name.trim() ||
      draft.manualEntry.job_url.trim() ||
      draft.gptQuestions.some((q) => q.trim()) ||
      draft.gptAnswers.some((a) => a.trim()),
  );
}

function isValidFilterResult(value: unknown): value is ApplicationDraft["filterResult"] {
  if (value === null) return true;
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  if (r.decision !== "HARD_SKIP" && r.decision !== "CONTINUE") return false;
  if (typeof r.reason !== "string") return false;
  return true;
}

function coerceWizardStep(step: unknown): ApplicationDraft["step"] {
  const n = typeof step === "number" ? step : Number(step);
  if (n >= 1 && n <= 4) return n as ApplicationDraft["step"];
  return 1;
}

/** Normalize persisted draft; returns null and clears storage when corrupt. */
export function loadApplicationDraft(clientId: string): ApplicationDraft | null {
  try {
    const raw = sessionStorage.getItem(applicationDraftKey(clientId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ApplicationDraft>;
    if (parsed.version !== 1) {
      clearApplicationDraft(clientId);
      return null;
    }
    if (!isValidFilterResult(parsed.filterResult ?? null)) {
      clearApplicationDraft(clientId);
      return null;
    }
    if (typeof parsed.filterJD !== "string") {
      clearApplicationDraft(clientId);
      return null;
    }
    const draft: ApplicationDraft = {
      ...emptyApplicationDraft(),
      ...parsed,
      filterJD: parsed.filterJD,
      filterResult: parsed.filterResult ?? null,
      filterStartedAt:
        typeof parsed.filterStartedAt === "number"
          ? parsed.filterStartedAt
          : null,
      memberView:
        parsed.memberView === "all" || parsed.memberView === "add"
          ? parsed.memberView
          : "add",
      step: coerceWizardStep(parsed.step),
      manualEntry: { ...EMPTY_MANUAL, ...(parsed.manualEntry ?? {}) },
      gptQuestions:
        Array.isArray(parsed.gptQuestions) && parsed.gptQuestions.length > 0
          ? parsed.gptQuestions.map(String)
          : [""],
      gptAnswers: Array.isArray(parsed.gptAnswers)
        ? parsed.gptAnswers.map(String)
        : [],
    };
    return draft;
  } catch {
    clearApplicationDraft(clientId);
    return null;
  }
}

export function saveApplicationDraft(
  clientId: string,
  draft: ApplicationDraft,
): void {
  try {
    if (!hasApplicationDraftContent(draft)) {
      sessionStorage.removeItem(applicationDraftKey(clientId));
      return;
    }
    sessionStorage.setItem(
      applicationDraftKey(clientId),
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
    );
  } catch {
    /* quota / private mode */
  }
}

export function clearApplicationDraft(clientId: string): void {
  cancelApplicationDraftDebounce(clientId);
  try {
    sessionStorage.removeItem(applicationDraftKey(clientId));
  } catch {
    /* ignore */
  }
}

const APPLY_RESTORE_SKIP_KEY = "community_apply_restore_disabled";
const APPLY_SESSION_PREFIX = "community_apply_";

/** Wipe all apply-workflow session keys and skip draft restore on next load. */
export function clearAllApplyWorkflowSession(clientId?: string | null): void {
  if (clientId) cancelApplicationDraftDebounce(clientId);
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(APPLY_SESSION_PREFIX)) keys.push(key);
    }
    for (const key of keys) sessionStorage.removeItem(key);
    sessionStorage.setItem(APPLY_RESTORE_SKIP_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function shouldSkipApplyDraftRestore(): boolean {
  try {
    if (sessionStorage.getItem(APPLY_RESTORE_SKIP_KEY) === "1") return true;
    return new URLSearchParams(window.location.search).has("applyReset");
  } catch {
    return false;
  }
}

export function consumeApplyDraftRestoreSkip(): void {
  try {
    sessionStorage.removeItem(APPLY_RESTORE_SKIP_KEY);
    const url = new URL(window.location.href);
    if (url.searchParams.has("applyReset")) {
      url.searchParams.delete("applyReset");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }
  } catch {
    /* ignore */
  }
}

/** Drop wizard progress when starting a new filter run; keep the JD being filtered. */
export function resetApplyWizardDraftForNewFilter(
  clientId: string,
  filterJD: string,
): void {
  saveApplicationDraft(clientId, {
    ...emptyApplicationDraft(),
    filterJD,
    memberView: "add",
  });
}

export function saveApplyWizardAfterFilter(
  clientId: string,
  filterJD: string,
  filterResult: JobFilterResult,
  manualEntry: ApplicationDraft["manualEntry"],
): void {
  saveApplicationDraft(clientId, {
    ...emptyApplicationDraft(),
    filterJD,
    filterResult,
    step: 1,
    manualEntry,
    memberView: "add",
  });
}

const APPLICATIONS_BOOTSTRAP_PREFIX = "community_apply_bootstrapped_";

export function isApplicationsPageBootstrapped(clientId: string): boolean {
  try {
    return (
      sessionStorage.getItem(`${APPLICATIONS_BOOTSTRAP_PREFIX}${clientId}`) ===
      "1"
    );
  } catch {
    return false;
  }
}

export function markApplicationsPageBootstrapped(clientId: string): void {
  try {
    sessionStorage.setItem(
      `${APPLICATIONS_BOOTSTRAP_PREFIX}${clientId}`,
      "1",
    );
  } catch {
    /* ignore */
  }
}

/** True when the member was mid-apply and should not see a full-page reload. */
export function isRestoringApplyWorkflow(clientId: string): boolean {
  const draft = loadApplicationDraft(clientId);
  if (!draft || !hasApplicationDraftContent(draft)) return false;
  return draft.memberView !== "all";
}

const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function cancelApplicationDraftDebounce(clientId: string): void {
  const existing = debounceTimers.get(clientId);
  if (existing) clearTimeout(existing);
  debounceTimers.delete(clientId);
}

/** Merge partial draft and persist (debounced). */
export function mergeApplicationDraft(
  clientId: string,
  partial: Partial<ApplicationDraft>,
  debounceMs = 200,
): void {
  const existing = debounceTimers.get(clientId);
  if (existing) clearTimeout(existing);

  debounceTimers.set(
    clientId,
    setTimeout(() => {
      debounceTimers.delete(clientId);
      const base = loadApplicationDraft(clientId) ?? emptyApplicationDraft();
      saveApplicationDraft(clientId, { ...base, ...partial });
    }, debounceMs),
  );
}
