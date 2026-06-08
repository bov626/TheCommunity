import type { MemberRow } from "./memberStorage";
import { buildJobFilterPrompt } from "@shared/jobCriteriaFilterPrompt";

export type JobFilterResult = {
  decision: "HARD_SKIP" | "CONTINUE";
  match_strength: "strong" | "moderate" | "weak" | "none";
  company: string;
  job_title: string;
  reason: string;
  skip_category: string;
  jd_required_years?: number | null;
  duplicate_of?: {
    id: string;
    job_title: string;
    company_name: string;
    applied_at: string | null;
    applied_date: string | null;
  };
};

export async function runJobFilterForMember(
  member: MemberRow,
  jobDescription: string,
): Promise<JobFilterResult> {
  const resumeText = member.resume_text?.trim() || "";
  if (!resumeText) {
    throw new Error("RESUME_TEXT_MISSING");
  }

  const filterPrompt = buildJobFilterPrompt(member, resumeText, jobDescription);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("API key not configured");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [{ role: "user", content: filterPrompt }],
    }),
  });

  const data = await response.json();
  const resultText = data.content?.[0]?.text || "{}";

  let filterResult: JobFilterResult;
  try {
    const jsonMatch =
      resultText.match(/```json\s*([\s\S]*?)\s*```/) ||
      resultText.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : resultText;
    filterResult = JSON.parse(jsonStr);
  } catch {
    filterResult = {
      decision: "CONTINUE",
      match_strength: "moderate",
      company: "Unknown",
      job_title: "Unknown",
      reason: "Could not parse filter result",
      skip_category: "none",
    };
  }

  if (
    filterResult.decision === "HARD_SKIP" &&
    filterResult.skip_category === "experience"
  ) {
    const candidateYears =
      parseInt(String(member.years_of_experience ?? "")) || 0;
    const jdYears = parseInt(String(filterResult.jd_required_years)) || 0;
    if (candidateYears > 0 && jdYears > 0) {
      const gap = jdYears - candidateYears;
      if (gap < 4) {
        filterResult.decision = "CONTINUE";
        filterResult.match_strength = gap <= 1 ? "strong" : "moderate";
        filterResult.reason = `${filterResult.reason} [OVERRIDE: Experience gap is only ${gap} year(s), under the 4-year threshold.]`;
        filterResult.skip_category = "none";
      }
    }
  }

  return filterResult;
}
