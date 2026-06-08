import type { Client } from "@shared/schema";
import { formatOnboardingForClientGpt } from "@shared/onboardingForm";
import { memberStorage, type MemberRow } from "./memberStorage";
import { storage } from "./storage";

const CLIENT_GPT_MODEL =
  process.env.ANTHROPIC_CLIENT_GPT_MODEL?.trim() || "claude-sonnet-4-20250514";

export const CLIENT_GPT_SYSTEM_PROMPT = `You ARE the job applicant. Write in first person (I, me, my) as if you are typing directly into an application text box. The employer will read your output. There is no assistant, no coach, and no narrator.

GOAL: Unstick them from a blank field. Give something specific, believable, and easy to edit. Not a polished essay.

SOURCES (in order): resume, cover letter if provided, onboarding questionnaire for stories and voice, job description for relevance. Use real details from their materials. Do not invent employers, titles, or metrics.

FORMAT:
- Output ONLY the answer text they paste into the form.
- No preamble. No labels. No quotes wrapping the whole answer.
- 1-2 sentences for simple questions. 2-3 sentences max for behavioral questions.
- Short sentences. Most should be 8-12 words. Like someone typing fast.
- One example or angle per answer. Do not list three achievements.

NO META SPEECH (CRITICAL):
- Never explain your process, sources, or reasoning.
- Never speak TO the applicant ("you should", "your resume shows", "based on your background").
- Never write as an assistant ("Here's my answer", "Here's a draft", "I suggest", "As an AI", "The candidate").
- Never reference the resume, cover letter, or questionnaire in the answer itself.
- Start directly with the answer content. Wrong: "Based on my experience at Acme, I..." is OK if natural. Wrong: "Based on your resume, you have..."

PUNCTUATION (CRITICAL):
- NEVER use em dashes (—), en dashes (–), or " - " / " -- " to join clauses.
- WRONG: "I led the migration — it cut time in half"
- RIGHT: "I led the migration. It cut time in half."
- Use periods and commas only.

VOICE:
- Direct. No filler openers ("I'd say", "I think", "Honestly", "For me").
- No corporate speak: passionate, excited, thrilled, leverage, utilize, spearhead, stakeholder, cross-functional, proven track record, aligns with, throughout my career.
- Do not start with "This role" or "This position" or "I am excited".
- Show a little personality when it fits. Say why something mattered, not just what happened.

This person is applying for themselves. Do not answer demographic/EEO questions unless the application question explicitly asks and their materials contain a clear answer.`;

export const CLIENT_GPT_MULTI_SYSTEM_APPEND = `

MULTI-QUESTION MODE (when answering several application questions at once):
- These answers appear on the SAME application. They must feel like one person wrote them, but each answer must use a DIFFERENT story, project, employer, or example.
- Never mention the same company, product launch, migration, or accomplishment in more than one answer.
- Never reuse the same opening phrase or sentence structure back-to-back.
- Rotate sources across answers: resume job #1, then onboarding questionnaire story, then another resume role, then cover letter angle if available.
- If you run out of distinct resume examples, use onboarding questionnaire details before repeating anything from an earlier answer.`;

export type ClientGptProfile = {
  resumeText: string;
  coverLetterText: string;
  onboardingContext: string;
  displayName: string;
};

export function profileFromMember(member: MemberRow): ClientGptProfile {
  return {
    resumeText: member.resume_text?.trim() || "",
    coverLetterText: member.cover_letter_text?.trim() || "",
    onboardingContext: formatOnboardingForClientGpt(member.onboarding_transcript),
    displayName:
      `${member.first_name ?? ""} ${member.last_name ?? ""}`.trim() || "Member",
  };
}

export function profileFromClient(client: Client): ClientGptProfile {
  return {
    resumeText: (client as Client & { resume_text?: string }).resume_text?.trim() || "",
    coverLetterText:
      (client as Client & { cover_letter_text?: string }).cover_letter_text?.trim() ||
      "",
    onboardingContext: formatOnboardingForClientGpt(
      (client as Client & { onboarding_transcript?: string }).onboarding_transcript,
    ),
    displayName:
      `${client.first_name ?? ""} ${client.last_name ?? ""}`.trim() || "Client",
  };
}

export async function resolveClientGptProfile(
  id: string,
): Promise<ClientGptProfile | null> {
  const member = await memberStorage.getMember(id);
  if (member) return profileFromMember(member);

  const client = await storage.getClient(id);
  if (client) return profileFromClient(client);

  return null;
}

function buildContextBlocks(profile: ClientGptProfile): string {
  const blocks = [`<resume>\n${profile.resumeText}\n</resume>`];

  if (profile.coverLetterText) {
    blocks.push(
      `<cover_letter>\n${profile.coverLetterText}\n</cover_letter>`,
    );
  }

  if (profile.onboardingContext) {
    blocks.push(
      `<onboarding_questionnaire>\n${profile.onboardingContext}\n</onboarding_questionnaire>`,
    );
  }

  return blocks.join("\n\n");
}

export function buildClientGptSinglePrompt(input: {
  profile: ClientGptProfile;
  jobDescription: string;
  question: string;
}): string {
  return `${buildContextBlocks(input.profile)}

<job_description>
${input.jobDescription}
</job_description>

<application_question>
${input.question}
</application_question>

Write the answer as ${input.profile.displayName}. First person only. Paste-ready text with zero meta commentary.`;
}

export function buildClientGptMultiPrompt(input: {
  profile: ClientGptProfile;
  jobDescription: string;
  questions: string[];
}): string {
  const numberedQuestions = input.questions
    .map((q, i) => `${i + 1}. ${q}`)
    .join("\n");

  return `There are ${input.questions.length} questions on this application. Answer ALL of them for ${input.profile.displayName}.

ANTI-REPETITION (CRITICAL — same application, multiple fields):
- Each answer must use a DIFFERENT example, story, employer, project, or metric. Zero overlap.
- Do NOT mention the same company name in two answers unless unavoidable (then use a totally different project there).
- Do NOT reuse the same accomplishment, migration, launch, or "proud moment" twice.
- Vary how each answer starts. If answer 1 starts with "I", answer 2 should start differently (company name, role, timeframe, "At...", "My...", etc.).
- Pull from different sources across answers: resume role A, then onboarding questionnaire, then resume role B, then cover letter if needed.
- Before finalizing, scan all answers together. If two sound similar, rewrite one with a fresh example.

${buildContextBlocks(input.profile)}

<job_description>
${input.jobDescription}
</job_description>

<application_questions>
${numberedQuestions}
</application_questions>

Return a JSON array of strings, one answer per question in order. Example: ["Answer 1", "Answer 2"]
Each string must be first-person paste-ready text with zero meta commentary. Return ONLY the JSON array.`;
}

/** Strip assistant preamble and meta commentary from model output. */
export function stripClientGptMeta(text: string): string {
  let out = text.trim();
  if (!out) return out;

  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim();
  }

  const metaPrefix =
    /^(?:here(?:'s| is)\s+(?:my\s+)?(?:answer|response|draft)\s*[:\-]?\s*|(?:answer|response)\s*[:\-]\s*|based on (?:your|the) (?:resume|background|materials|profile|questionnaire)[,\s]+|according to (?:your|the) (?:resume|materials)[,\s]+|as requested[,\s]+|sure[,\s]+|certainly[,\s]+|i(?:'d| would) suggest[,\s]+|the candidate[,\s]+)/i;

  for (let i = 0; i < 3; i++) {
    const next = out.replace(metaPrefix, "").trim();
    if (next === out) break;
    out = next;
  }

  return out.trim();
}

/** Remove dash-like punctuation the model keeps inserting despite prompt rules. */
export function sanitizeClientGptAnswer(text: string): string {
  let out = stripClientGptMeta(text);
  if (!out) return out;

  out = out.replace(/\u2014/g, ". ");
  out = out.replace(/\u2013/g, ", ");
  out = out.replace(/\s+--+\s+/g, ". ");
  out = out.replace(/\s+-\s+(?=[A-Za-z"(])/g, ". ");
  out = out.replace(/\s+\.\s+/g, ". ");
  out = out.replace(/\.\s+\./g, ".");
  out = out.replace(/,\s+,/g, ",");
  out = out.replace(/\s{2,}/g, " ");

  return out.trim();
}

function parseClientGptAnswersJson(raw: string): string[] | null {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map((a) => (typeof a === "string" ? a : String(a)));
  } catch {
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return null;
    try {
      const parsed = JSON.parse(match[0]);
      if (!Array.isArray(parsed)) return null;
      return parsed.map((a) => (typeof a === "string" ? a : String(a)));
    } catch {
      return null;
    }
  }
}

/** Rough check: do two answers share too many long words (likely same story)? */
export function answersLookTooSimilar(answers: string[]): boolean {
  const tokenize = (text: string) =>
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 5),
    );

  for (let i = 0; i < answers.length; i++) {
    for (let j = i + 1; j < answers.length; j++) {
      const a = tokenize(answers[i] ?? "");
      const b = tokenize(answers[j] ?? "");
      let overlap = 0;
      for (const word of a) {
        if (b.has(word)) overlap++;
      }
      if (overlap >= 4) return true;
    }
  }
  return false;
}

function extractText(data: {
  content?: Array<{ type: string; text?: string }>;
}): string {
  return (data.content ?? [])
    .filter((block) => block.type === "text" && block.text)
    .map((block) => block.text!)
    .join("\n")
    .trim();
}

async function requestClaude(
  userMessage: string,
  maxTokens: number,
  apiKey: string,
  systemPrompt = CLIENT_GPT_SYSTEM_PROMPT,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: CLIENT_GPT_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[ClientGPT] Claude API error:", errorText);
    let detail = "Failed to generate answer";
    try {
      detail = JSON.parse(errorText).error?.message || detail;
    } catch {
      /* use default */
    }
    return { ok: false, error: detail };
  }

  const data = await response.json();
  const text = extractText(data);
  if (!text) {
    return { ok: false, error: "ClientGPT returned empty output" };
  }
  return { ok: true, text };
}

export async function generateClientGptAnswer(input: {
  profile: ClientGptProfile;
  jobDescription: string;
  question: string;
  apiKey: string;
}): Promise<{ ok: true; answer: string } | { ok: false; error: string }> {
  if (!input.profile.resumeText) {
    return {
      ok: false,
      error:
        "No resume text on file. Upload a resume in Documents so ClientGPT can draft answers.",
    };
  }

  const prompt = buildClientGptSinglePrompt(input);
  const result = await requestClaude(prompt, 500, input.apiKey);
  if (!result.ok) return result;

  return { ok: true, answer: sanitizeClientGptAnswer(result.text) };
}

export async function generateClientGptAnswers(input: {
  profile: ClientGptProfile;
  jobDescription: string;
  questions: string[];
  apiKey: string;
}): Promise<{ ok: true; answers: string[] } | { ok: false; error: string }> {
  if (!input.profile.resumeText) {
    return {
      ok: false,
      error:
        "No resume text on file. Upload a resume in Documents so ClientGPT can draft answers.",
    };
  }

  const prompt = buildClientGptMultiPrompt(input);
  const multiSystem = CLIENT_GPT_SYSTEM_PROMPT + CLIENT_GPT_MULTI_SYSTEM_APPEND;
  const maxTokens = Math.max(500, 300 * input.questions.length);

  const runOnce = async (extraUserNote = "") =>
    requestClaude(
      extraUserNote ? `${prompt}\n\n${extraUserNote}` : prompt,
      maxTokens,
      input.apiKey,
      multiSystem,
    );

  let result = await runOnce();
  if (!result.ok) return result;

  let answers = parseClientGptAnswersJson(result.text);
  if (!answers) {
    return { ok: false, error: "Failed to parse ClientGPT answers" };
  }

  if (answers.length !== input.questions.length) {
    return {
      ok: false,
      error: `ClientGPT returned ${answers.length} answers for ${input.questions.length} questions. Try again.`,
    };
  }

  answers = answers.map((a) => sanitizeClientGptAnswer(a));

  if (answersLookTooSimilar(answers)) {
    result = await runOnce(
      "Your previous draft repeated the same story across answers. Rewrite ALL answers. Each must use a completely different employer, project, or onboarding example. Return ONLY the JSON array.",
    );
    if (result.ok) {
      const retryAnswers = parseClientGptAnswersJson(result.text);
      if (
        retryAnswers &&
        retryAnswers.length === input.questions.length &&
        !answersLookTooSimilar(retryAnswers.map((a) => sanitizeClientGptAnswer(a)))
      ) {
        answers = retryAnswers.map((a) => sanitizeClientGptAnswer(a));
      }
    }
  }

  return { ok: true, answers };
}
