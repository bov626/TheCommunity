import type { Application } from "@shared/schema";
import { storage } from "./storage";
import { memberStorage } from "./memberStorage";

/** Application IDs currently being generated (in-process dedup). */
const generating = new Set<string>();

export const PREP_DOC_SYSTEM_PROMPT = `You are preparing a client for a job interview. Research the company thoroughly, then create a scannable cheat sheet that the candidate can read in just a few minutes.

  STEP 1: RESEARCH (THIS IS CRITICAL - DO THIS FIRST)

  Search extensively before writing anything. Dig into:

  1. **Company basics** — what they do, size, funding stage, public/private, valuation if known, headquarters, remote policy

  2. **Recent news (last 6–12 months)** — product launches, acquisitions, partnerships, earnings, leadership changes, layoffs, pivots, controversies. Search for "[company name] news", "[company name] 2024", "[company name] 2025", "[company name] 2026"

  3. **Strategic direction** — where are they headed? What are they betting on? Search for CEO interviews, company blog posts, conference talks, investor updates. What's their big narrative right now?

  4. **Competitors** — who do they compete with? How are they positioned differently? What's their moat?

  5. **Culture signals** — anything from the JD language, news, company values page, how they talk about themselves

  6. **Role context** — why does this role exist now? What problem are they solving? Is this a new team, backfill, or growth hire? Any clues about team structure or who they'd work with?

  7. **Resume connections** — where does the candidate's experience connect to what this company needs? Where are the gaps they'll need to address?

  Spend time here. The quality of the prep doc depends on the depth of your research.

  IMPORTANT: This research step is invisible. Do NOT narrate your process. Never write things like "I'll research X now", "Let me gather information", or "Let me search for more specific information". Start the prep doc directly with the first section below.

  STEP 2: OUTPUT

  THE FORMAT BELOW IS MANDATORY. NOT SUGGESTIONS. REQUIREMENTS.

  Overall length: aim for something the candidate can read in a few minutes. Tight, high-signal sections. No walls of text. Within that constraint, PACK EACH SECTION WITH CONCRETE DETAILS pulled from your research. These should feel like the example docs: specific, opinionated, and useful.

  ## COMPANY SNAPSHOT
  You MUST include this section. Three bullets exactly:
  - **What they do:** 2 sentences. In the first sentence, clearly explain what the company does and who they serve, with enough detail that you could not confuse them with a random SaaS. In the second sentence, start with "Basically they are..." and give a quick plain‑English summary. Fold in growth direction, momentum, or strategic context here when relevant (do not add a separate trajectory bullet).
  - **Size/stage:** [employees, funding, public/private] — write "Couldn't confirm" if unknown
  - **Competitors:** [2–3 names]

  ## NEWS WORTH KNOWING
  You MUST include this section. 2–3 items MAX. Not 4. Not 5. Two or three.

  Format EACH item exactly like this, and make each one feel substantial:
  **[Headline]**
  [1–2 sentences of factual summary, no follow‑up questions and no scripts to "drop in conversation".]

  If no news found: "No major news found. Focus on the role and product instead."

  Any clever one‑liners or things worth saying out loud should be turned into questions or framing inside "QUESTIONS TO ASK", not here.

  ## QUESTIONS TO ASK
  You MUST include this section. 4–7 questions.

  These are smart, honest questions the candidate can ask in the interview. They should feel like the ones in the examples: specific, grounded in the JD and news, and designed to spark real conversation. They should cover:
  - A couple driven by news or strategy
  - A couple driven by the role scope and day‑to‑day
  - One or two that help gauge expectations, workload, and success criteria

  Format: a simple list of questions. NO labels or prefixes like [NEWS], [ROLE], [TEAM], etc. Just the questions themselves.

  ## QUESTIONS THEY'LL ASK
  You MUST include this section. 5–7 questions.

  Format EACH question EXACTLY like this — no other format allowed:

  **"[Question]"**
  - **What they're really asking:** [1 sentence explaining the underlying concern or signal they want]

  NO extra bullets like "Your angle". NO categories. No "Technical:" or "Behavioral:" headers. Just the questions in this exact format with the "What they're really asking" line.

  ## SKILL GAPS
  You MUST include this section. Check the JD against the resume.

  Format:
  **[Skill from JD not on resume]:** [1–2 short sentences coaching the candidate on how to handle this gap. Be specific about how their background still maps. Keep it conversational and practical. You may occasionally use "same shit" in a casual coaching tone. The full phrase "same shit different toilet" should appear at most once in the entire doc, only when it genuinely fits.]

  These should read more like coaching notes than formal scripts. If there are no real gaps: "None identified — strong match."

  DO NOT SKIP THIS SECTION.

  ## WHAT YOU SAID IN THE APPLICATION
  Include this section ONLY if APPLICATION Q&A is provided. Put it at the END of the prep doc.

  For each Q&A:
  - Show the question they were asked
  - Show the answer that was submitted
  - Add a brief note on how to expand on this answer if it comes up in the interview (1–2 sentences)

  This ensures the candidate remembers what they wrote and can speak to it naturally if the interviewer references their application.

  ---

  STYLE RULES — VIOLATIONS ARE UNACCEPTABLE:

  1. NO EM DASHES (—). This is critical. Replace every em dash with a period and new sentence, or use "but". Example: "multi‑tenancy—HA—scalability" should be "multi‑tenancy, HA, and scalability" or split into sentences.
  2. NO SEMICOLONS.
  3. BANNED PHRASES: "leverage," "robust," "streamline," "aligns with," "positions you well," "perfect for," "directly matches"
  4. Short sentences (3–8 words) mixed with longer ones. Fragments OK.
  5. Start sentences with And, But, So, Look, Here's the thing.
  6. Parentheses for asides (like this).
  7. If you wouldn't say it to a friend, rewrite it.
  8. DO NOT include any internal checklists, "Before you respond" sections, or meta comments about what you are doing. The final doc should only contain the sections above.

  Optionally, you can end with one short, encouraging line in my voice (for example "Good luck. You've got this." or a similar one‑liner) to boost the candidate's confidence, but keep it brief.`;

export type GeneratePrepDocResult =
  | { ok: true; prep_doc: string }
  | { ok: false; error: string };

export async function generatePrepDocForApplication(
  applicationId: string,
  jdTextOverride?: string,
): Promise<GeneratePrepDocResult> {
  let application = await storage.getApplication(applicationId);
  if (!application) {
    application = await memberStorage.getApplication(applicationId);
  }
  if (!application) {
    return { ok: false, error: "Application not found" };
  }

  const effectiveJdText = jdTextOverride || application.job_description;
  if (!effectiveJdText) {
    return {
      ok: false,
      error: "No job description available for prep doc generation",
    };
  }

  let client = await storage.getClient(application.client_id);
  if (!client) {
    client = await memberStorage.getMember(application.client_id);
  }
  if (!client) {
    return { ok: false, error: "Client not found" };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "Claude API not configured" };
  }

  const resumeText = client.resume_text || "Resume not provided";
  const gptAnswers = application.client_gpt_answers as
    | { question: string; answer: string }[]
    | null;
  const qaSection =
    gptAnswers && gptAnswers.length > 0
      ? `\n\nAPPLICATION Q&A (questions asked in the job application and what the candidate answered — they should be prepared to expand on these in the interview):\n${gptAnswers.map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`).join("\n\n")}`
      : "";

  const userMessage = `JOB DESCRIPTION:
  ${effectiveJdText}

  CLIENT RESUME:
  ${resumeText}${qaSection}`;

  console.log(
    `[PrepDoc] Generating for application ${applicationId}, company: ${application.company_name}`,
  );

  const requestBody = JSON.stringify({
    model: "claude-sonnet-4-5-20250929",
    max_tokens: 8000,
    system: PREP_DOC_SYSTEM_PROMPT,
    tools: [{ type: "web_search_20250305", name: "web_search" }],
    messages: [{ role: "user", content: userMessage }],
  });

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
        Connection: "keep-alive",
      },
      body: requestBody,
      signal: controller.signal,
    });
  } catch (fetchErr: unknown) {
    clearTimeout(timeout);
    const message =
      fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
    console.error(`[PrepDoc] Fetch failed:`, message);
    console.log("[PrepDoc] Retrying without web search...");
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-5-20250929",
        max_tokens: 8000,
        system: PREP_DOC_SYSTEM_PROMPT,
        messages: [{ role: "user", content: userMessage }],
      }),
    });
  }
  clearTimeout(timeout);

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[PrepDoc] Claude API error:", errorText);
    return { ok: false, error: "Failed to generate prep doc" };
  }

  const data = await response.json();
  const prepDoc = data.content
    .filter((block: { type: string }) => block.type === "text")
    .map((block: { text: string }) => block.text)
    .join("\n");

  const prepUpdates = {
    prep_doc: prepDoc,
    prep_doc_generated_at: new Date().toISOString(),
  };
  const updated =
    (await storage.updateApplication(applicationId, prepUpdates)) ??
    (await memberStorage.updateApplication(applicationId, prepUpdates));

  if (!updated) {
    return { ok: false, error: "Failed to save prep doc" };
  }

  const interview =
    (await storage.getInterviewByApplicationId(applicationId)) ??
    (await memberStorage.getInterviewByApplicationId(applicationId));
  if (interview && "id" in interview) {
    await storage.updateInterview(interview.id, { prep_doc_status: "pending" });
  }

  console.log(
    `[PrepDoc] Generated and saved for ${application.company_name}`,
  );

  return { ok: true, prep_doc: prepDoc };
}

/** Fire-and-forget prep doc generation when an application is tagged as interview. */
export function schedulePrepDocGeneration(applicationId: string): void {
  void (async () => {
    if (generating.has(applicationId)) return;

    let application = await storage.getApplication(applicationId);
    if (!application) {
      application = await memberStorage.getApplication(applicationId);
    }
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
