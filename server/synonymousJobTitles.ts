const SYSTEM_PROMPT = `You are a job market expert. When given a job title, first normalize it to its proper full title — "PM" becomes "Product Manager", "SWE" becomes "Software Engineer", "dev" becomes "Software Developer", "BA" becomes "Business Analyst". Fix any spelling errors. Then return only commonly posted US LinkedIn job titles that are functionally synonymous — no retraining required. Never use markdown. Never use code blocks. Never use backticks. Never explain anything. Output must start with [ and end with ]. Nothing before the bracket, nothing after.`;

const USER_PROMPT_BASE = `Return a JSON array of synonymous job titles. Include the normalized version of the input title as the first element. Highly confident matches only. Return nothing except the JSON array.`;

export const MAX_TARGET_JOB_TITLES = 10;

export class SynonymousTitlesError extends Error {
  constructor(
    message: string,
    readonly statusCode = 500,
  ) {
    super(message);
    this.name = "SynonymousTitlesError";
  }
}

function parseTitleArray(text: string): string[] {
  const trimmed = text.trim();
  const arrayMatch = trimmed.match(/\[[\s\S]*\]/);
  const jsonStr = arrayMatch ? arrayMatch[0] : trimmed;
  const parsed = JSON.parse(jsonStr);
  if (!Array.isArray(parsed)) {
    throw new Error("Expected JSON array");
  }
  return parsed
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function fetchSynonymousTitlesForOne(
  jobTitle: string,
  apiKey: string,
  maxForRequest: number,
): Promise<string[]> {
  const perTitleMax = Math.max(2, Math.min(6, maxForRequest));
  const userPrompt = `${USER_PROMPT_BASE} Return ${perTitleMax} titles total at most.`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 512,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `${userPrompt}\n\nJob title: ${jobTitle.trim()}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(
      "[synonymous-job-titles] API error:",
      response.status,
      errorText,
    );
    throw new SynonymousTitlesError(
      response.status === 401
        ? "Anthropic API key is invalid"
        : "Anthropic request failed",
      response.status === 401 ? 503 : 502,
    );
  }

  const data = await response.json();
  const resultText = data.content?.[0]?.text || "[]";
  try {
    return parseTitleArray(resultText).slice(0, perTitleMax);
  } catch (e) {
    console.error("[synonymous-job-titles] parse error:", resultText, e);
    throw new SynonymousTitlesError(
      "Could not parse synonymous titles from AI response",
    );
  }
}

export async function fetchSynonymousJobTitles(
  inputTitles: string[],
  limit = MAX_TARGET_JOB_TITLES,
): Promise<string[]> {
  const titles = inputTitles.map((t) => t.trim()).filter(Boolean);
  if (titles.length === 0) return [];

  const maxResults = Math.max(1, Math.min(limit, MAX_TARGET_JOB_TITLES));

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new SynonymousTitlesError(
      "ANTHROPIC_API_KEY is not set on the server. Add it to community-hub/.env and restart the dev server.",
      503,
    );
  }

  const seen = new Set<string>();
  const results: string[] = [];

  for (const title of titles) {
    if (results.length >= maxResults) break;
    const remaining = maxResults - results.length;
    const synonyms = await fetchSynonymousTitlesForOne(title, apiKey, remaining);
    for (const synonym of synonyms) {
      if (results.length >= maxResults) break;
      const key = synonym.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        results.push(synonym);
      }
    }
  }

  return results;
}
