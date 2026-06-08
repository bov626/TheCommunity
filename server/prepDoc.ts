import type { Application } from "@shared/schema";
import { memberStorage } from "./memberStorage";
import {
  hooliPresetPrepFields,
  isHooliCompanyName,
} from "@shared/hooliPrepDoc";

/** Application IDs currently being generated (in-process dedup). */
const generating = new Set<string>();

const PREP_DOC_MODEL =
  process.env.ANTHROPIC_PREP_MODEL?.trim() || "claude-sonnet-4-20250514";

export const PREP_DOC_SYSTEM_PROMPT = `You write interview prep cheat sheets for job candidates. The candidate will read your output directly. It must look like a finished document, never a draft or a message to someone else.

  CRITICAL OUTPUT RULE (READ FIRST):
  - Your response is ONLY the prep doc. Nothing else.
  - Your first line MUST be exactly: ## COMPANY SNAPSHOT
  - Do NOT write any text before ## COMPANY SNAPSHOT. No intro. No preamble. No "Based on my research". No "I can see from the search results". No "Let me search". No "Now I understand". No "However, I'll still provide". No acknowledgments about fictional companies, TV shows, parody, satire, or humor in the job description.
  - Treat every company and role as a real interview the candidate is preparing for. Write as if the opportunity is real even when the job description is unusual, playful, or thin on details. Use the JD and resume. Do not break the fourth wall.
  - Research and web search are invisible. Never mention searching, research steps, search results, or your reasoning process anywhere in the output.

  RESEARCH (INVISIBLE — DO NOT DESCRIBE THIS IN OUTPUT):
  Before writing, gather context on company basics, recent news, strategy, competitors, culture, role context, and resume fit. If web search turns up little, or the company name is obscure, still produce a complete doc from the JD and resume. If you cannot confirm size/stage, write "Couldn't confirm".

  REQUIRED SECTIONS (in this order):

  ## COMPANY SNAPSHOT
  Three bullets exactly:
  - **What they do:** 2 sentences. First sentence explains what the company does and who they serve. Second sentence starts with "Basically they are..." and gives a plain-English summary. Fold in growth direction or momentum when relevant.
  - **Size/stage:** [employees, funding, public/private] — or "Couldn't confirm"
  - **Competitors:** [2–3 names, or best-guess peers from the JD/industry if unknown]

  ## NEWS WORTH KNOWING
  2–3 items MAX. Format each as:
  **[Headline]**
  [1–2 sentences of factual summary]

  If no news found: "No major news found. Focus on the role and product instead."

  ## QUESTIONS TO ASK
  4–7 questions. Simple list. No [NEWS] or [ROLE] labels. Grounded in the JD and company context.

  ## QUESTIONS THEY'LL ASK
  5–7 questions. Format EACH exactly as:
  **"[Question]"**
  - **What they're really asking:** [1 sentence]

  No "Technical:" headers. No "Your angle" bullets.

  ## SKILL GAPS
  Check JD against resume. Format:
  **[Skill from JD not on resume]:** [1–2 coaching sentences]

  If no real gaps: "None identified — strong match."

  ## WHAT YOU SAID IN THE APPLICATION
  Include ONLY if APPLICATION Q&A is provided in the user message. Put at the END.

  STYLE RULES:
  1. NO EM DASHES (—). Use periods or commas instead.
  2. NO SEMICOLONS.
  3. BANNED PHRASES: "leverage," "robust," "streamline," "aligns with," "positions you well," "perfect for," "directly matches"
  4. Short sentences mixed with longer ones. Fragments OK.
  5. Parentheses for asides (like this).
  6. BANNED META LANGUAGE (never appear anywhere in output): "search results", "my research", "let me search", "I can see", "I now understand", "based on my research", "fictional", "TV show", "HBO", "Silicon Valley", "parody", "satirical", "humorous request", "acknowledge", "as an AI", "I'll provide a professional response", "before you respond", "internal checklist"
  7. The doc contains ONLY the sections above (plus optional one-line sign-off at the very end).

  Optional: end with one brief encouraging line (e.g. "Good luck. You've got this.").`;

export type GeneratePrepDocResult =
  | { ok: true; prep_doc: string }
  | { ok: false; error: string };

function extractPrepDocText(data: {
  content?: Array<{ type: string; text?: string }>;
}): string {
  return (data.content ?? [])
    .filter((block) => block.type === "text" && block.text)
    .map((block) => block.text!)
    .join("\n")
    .trim();
}

const PREP_DOC_SECTION_MARKERS = [
  "## COMPANY SNAPSHOT",
  "## NEWS WORTH KNOWING",
  "## QUESTIONS TO ASK",
  "## QUESTIONS THEY'LL ASK",
  "## SKILL GAPS",
  "## WHAT YOU SAID IN THE APPLICATION",
] as const;

/** Strip model preamble / meta commentary so clients only see the doc sections. */
export function sanitizePrepDocOutput(text: string): string {
  let out = text.trim();
  if (!out) return out;

  const snapshotIdx = out.search(/^## COMPANY SNAPSHOT/m);
  if (snapshotIdx > 0) {
    out = out.slice(snapshotIdx).trim();
  } else if (snapshotIdx < 0) {
    let earliest = -1;
    for (const marker of PREP_DOC_SECTION_MARKERS) {
      const idx = out.indexOf(marker);
      if (idx >= 0 && (earliest < 0 || idx < earliest)) earliest = idx;
    }
    if (earliest > 0) out = out.slice(earliest).trim();
  }

  return out;
}

function prepDocLooksValid(text: string): boolean {
  return /^## COMPANY SNAPSHOT/m.test(text.trim());
}

async function requestPrepDocFromClaude(
  userMessage: string,
  apiKey: string,
  options: { webSearch: boolean },
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const body: Record<string, unknown> = {
    model: PREP_DOC_MODEL,
    max_tokens: 8000,
    system: PREP_DOC_SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
  };
  if (options.webSearch) {
    body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 300000);

  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (fetchErr: unknown) {
    clearTimeout(timeout);
    const message =
      fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
    return { ok: false, error: message || "Prep doc request failed" };
  }
  clearTimeout(timeout);

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[PrepDoc] Claude API error:", errorText);
    let detail = "Failed to generate prep doc";
    try {
      const parsed = JSON.parse(errorText) as { error?: { message?: string } };
      detail = parsed.error?.message || detail;
    } catch {
      /* use default */
    }
    return { ok: false, error: detail };
  }

  const data = await response.json();
  const text = extractPrepDocText(data);
  if (!text) {
    return { ok: false, error: "Prep doc came back empty" };
  }
  return { ok: true, text };
}

export async function generatePrepDocForApplication(
  applicationId: string,
  jdTextOverride?: string,
): Promise<GeneratePrepDocResult> {
  const application = await memberStorage.getApplication(applicationId);
  if (!application) {
    return { ok: false, error: "Application not found" };
  }

  const effectiveJdText = jdTextOverride?.trim() || application.job_description;
  if (!effectiveJdText?.trim()) {
    return {
      ok: false,
      error: "No job description available for prep doc generation",
    };
  }

  if (isHooliCompanyName(application.company_name)) {
    const preset = hooliPresetPrepFields();
    const prepUpdates: Record<string, string> = { ...preset };
    if (jdTextOverride?.trim()) {
      prepUpdates.job_description = jdTextOverride.trim();
    }
    const updated = await memberStorage.updateApplication(
      applicationId,
      prepUpdates,
    );
    if (!updated) {
      return { ok: false, error: "Failed to save prep doc" };
    }
    return { ok: true, prep_doc: preset.prep_doc };
  }

  const member = await memberStorage.getMember(application.client_id);
  if (!member) {
    return { ok: false, error: "Member not found" };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "Claude API not configured" };
  }

  const resumeText = member.resume_text || "Resume not provided";
  const gptAnswers = application.client_gpt_answers as
    | { question: string; answer: string }[]
    | null;
  const qaSection =
    gptAnswers && gptAnswers.length > 0
      ? `\n\nAPPLICATION Q&A (questions asked in the job application and what the candidate answered — they should be prepared to expand on these in the interview):\n${gptAnswers.map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`).join("\n\n")}`
      : "";

  const userMessage = `Write the interview prep doc for this candidate.

COMPANY: ${application.company_name}
ROLE: ${application.job_title}

JOB DESCRIPTION:
${effectiveJdText}

CLIENT RESUME:
${resumeText}${qaSection}

Remember: your response must begin with ## COMPANY SNAPSHOT. No preamble, no meta commentary, no mention of research or search.`;

  console.log(
    `[PrepDoc] Generating for application ${applicationId}, company: ${application.company_name}`,
  );

  let generated = await requestPrepDocFromClaude(userMessage, apiKey, {
    webSearch: true,
  });
  if (!generated.ok) {
    console.log("[PrepDoc] Retrying without web search...");
    generated = await requestPrepDocFromClaude(userMessage, apiKey, {
      webSearch: false,
    });
  }
  if (!generated.ok) {
    return { ok: false, error: generated.error };
  }

  let prepDocText = sanitizePrepDocOutput(generated.text);
  if (!prepDocLooksValid(prepDocText)) {
    console.warn(
      `[PrepDoc] Output missing ## COMPANY SNAPSHOT for ${applicationId}, retrying without web search`,
    );
    generated = await requestPrepDocFromClaude(userMessage, apiKey, {
      webSearch: false,
    });
    if (!generated.ok) {
      return { ok: false, error: generated.error };
    }
    prepDocText = sanitizePrepDocOutput(generated.text);
  }

  if (!prepDocLooksValid(prepDocText)) {
    return {
      ok: false,
      error: "Prep doc did not match the required format. Try again.",
    };
  }

  const prepUpdates: Record<string, string> = {
    prep_doc: prepDocText,
    prep_doc_generated_at: new Date().toISOString(),
  };
  if (jdTextOverride?.trim()) {
    prepUpdates.job_description = jdTextOverride.trim();
  }

  const updated = await memberStorage.updateApplication(
    applicationId,
    prepUpdates,
  );
  if (!updated) {
    return { ok: false, error: "Failed to save prep doc" };
  }

  const interview =
    await memberStorage.getInterviewByApplicationId(applicationId);
  if (interview?.id) {
    try {
      await memberStorage.updateInterview(interview.id, {
        prep_doc_status: "pending",
      });
    } catch (err) {
      console.warn("[PrepDoc] interview status update failed:", err);
    }
  }

  console.log(
    `[PrepDoc] Generated and saved for ${application.company_name}`,
  );

  return { ok: true, prep_doc: prepDocText };
}

/** Fire-and-forget prep doc generation when an application is tagged as interview. */
export function schedulePrepDocGeneration(applicationId: string): void {
  void (async () => {
    if (generating.has(applicationId)) return;

    const application = await memberStorage.getApplication(applicationId);
    if (!application) return;
    if (application.prep_doc || application.prep_doc_generated_at) {
      console.log(
        `[PrepDoc] Skipping auto-gen for ${applicationId}: prep doc already exists`,
      );
      return;
    }
    if (!application.job_description) {
      console.warn(
        `[PrepDoc] Skipping auto-gen for ${application.company_name}: no job_description on application`,
      );
      return;
    }

    generating.add(applicationId);
    try {
      const result = await generatePrepDocForApplication(applicationId);
      if (!result.ok) {
        console.error(
          `[PrepDoc] Auto-gen failed for ${applicationId}:`,
          result.error,
        );
      }
    } finally {
      generating.delete(applicationId);
    }
  })();
}

export function isApplicationPendingPrepReview(app: Application): boolean {
  return Boolean(app.prep_doc && app.prep_doc_generated_at && !app.prep_doc_reviewed_at);
}
