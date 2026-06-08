export type OnboardingTranscript = {
  answers: Record<string, unknown>;
  totalPoints: number;
  tier: string | null;
  linkedIn: string | null;
  resumePath: string | null;
  coverLetterPath: string | null;
  submittedAt: string | null;
};

export const ONBOARDING_ANSWER_LABELS: Record<string, string> = {
  bestJob: "Best job ever",
  careerChoice: "How they chose their career",
  mentors: "Teachers & mentors",
  beyondJobDescription: "Beyond job description",
  colleaguesComeToYouFor: "What colleagues come to them for",
  careerHistory: "Full career history",
  targetRoles: "Target role titles",
  impactPerRole: "Key impact per role",
  impactMetrics: "Impact metrics",
  principlesQuotes: "Guiding quote or idea",
  bookOrMovie: "Book or movie seen more than once",
  unlistedAccomplishment: "Unlisted accomplishment",
  hobbiesSideProjects: "Hobbies & side projects",
  promoted: "Promotions",
  anythingElse: "Anything else",
};

export const ONBOARDING_ANSWER_DISPLAY_ORDER = [
  "bestJob",
  "careerChoice",
  "mentors",
  "beyondJobDescription",
  "colleaguesComeToYouFor",
  "targetRoles",
  "careerHistory",
  "impactPerRole",
  "impactMetrics",
  "principlesQuotes",
  "bookOrMovie",
  "unlistedAccomplishment",
  "hobbiesSideProjects",
  "promoted",
  "anythingElse",
] as const;

export const ONBOARDING_ANSWER_HIDDEN_KEYS = new Set([
  "resumeFileName",
  "coverLetterFileName",
  "linkedIn",
]);

export function parseOnboardingTranscript(
  raw: string | null | undefined,
): OnboardingTranscript | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const answers =
      parsed.answers && typeof parsed.answers === "object"
        ? (parsed.answers as Record<string, unknown>)
        : {};
    return {
      answers,
      totalPoints: Number(parsed.totalPoints) || 0,
      tier: typeof parsed.tier === "string" ? parsed.tier : null,
      linkedIn: typeof parsed.linkedIn === "string" ? parsed.linkedIn : null,
      resumePath:
        typeof parsed.resumePath === "string" ? parsed.resumePath : null,
      coverLetterPath:
        typeof parsed.coverLetterPath === "string"
          ? parsed.coverLetterPath
          : null,
      submittedAt:
        typeof parsed.submittedAt === "string" ? parsed.submittedAt : null,
    };
  } catch {
    return null;
  }
}

export function formatOnboardingAnswerValue(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

export function hasOnboardingAnswers(
  transcript: OnboardingTranscript | null | undefined,
): boolean {
  if (!transcript) return false;
  for (const [key, value] of Object.entries(transcript.answers)) {
    if (ONBOARDING_ANSWER_HIDDEN_KEYS.has(key)) continue;
    if (formatOnboardingAnswerValue(value)) return true;
  }
  return false;
}

/** Plain-text summary of questionnaire answers for AI context (ClientGPT, etc.). */
export function formatOnboardingForClientGpt(
  raw: string | null | undefined,
): string {
  const transcript = parseOnboardingTranscript(raw);
  if (!transcript || !hasOnboardingAnswers(transcript)) return "";

  const lines: string[] = [];
  const used = new Set<string>();

  for (const key of ONBOARDING_ANSWER_DISPLAY_ORDER) {
    const value = formatOnboardingAnswerValue(transcript.answers[key]);
    if (!value) continue;
    used.add(key);
    const label = ONBOARDING_ANSWER_LABELS[key] ?? key;
    lines.push(`${label}: ${value}`);
  }

  for (const [key, rawValue] of Object.entries(transcript.answers)) {
    if (used.has(key) || ONBOARDING_ANSWER_HIDDEN_KEYS.has(key)) continue;
    const value = formatOnboardingAnswerValue(rawValue);
    if (!value) continue;
    lines.push(`${key}: ${value}`);
  }

  return lines.join("\n\n");
}
