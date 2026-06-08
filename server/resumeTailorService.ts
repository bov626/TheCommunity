import type { MemberRow } from "./memberStorage";
import { analyzeAtsAlignment } from "./resumeTailorKeywords";

export type TailorSkillLine = {
  label: string;
  before: string;
  after: string;
  added: string[];
  removed: string[];
  note?: string;
};

export type ResumeTailorSectionsResult = {
  coverage_percent: number;
  missing_keywords: string[];
  role_label: string;
  summary: {
    before: string;
    after: string;
    added: string[];
    removed: string[];
    note?: string;
  };
  skill_lines: TailorSkillLine[];
};

function buildSummarySkillsTailorSystemPrompt(member: MemberRow): string {
  const requiredSkills = (member.required_skills ?? []).join(", ");
  const niceToHave = (member.nice_to_have_skills ?? []).join(", ");

  return `You are a resume tailoring coach (Jumpseat). Optimize for how ATS systems actually score resumes — NOT generic LLM keyword stuffing.

<how_ats_works>
- ATS parses structured sections (summary, skills, experience) and matches weighted requirements from the JD.
- Required qualifications matter most; preferred/nice-to-have matter less.
- Modern ATS accept semantic equivalents — you do NOT need to copy every JD phrase verbatim.
- Repeated keyword stuffing and unnatural comma-list padding hurt readability and can reduce recruiter trust.
- One natural mention of a term in the right section beats repeating it across summary + skills + bullets.
</how_ats_works>

<your_goal>
Make 2–4 subtle, surgical edits total across summary + skills. Prefer vocabulary swaps over list expansion.
If the resume already aligns well, return minimal or zero changes — do NOT force edits.
</your_goal>

SCOPE: ONLY tailor the SUMMARY and SKILLS sections. Do not suggest bullet or experience edits.

<summary_rules>
- The summary is ALWAYS about two sentences (Chris Allen resume format).
- "before" must be copied verbatim from the resume summary (the professional headline under the name, before experience).
- "after" must stay roughly the same character count as "before" (within ±15%). Avoid hanging words on the last line.
- At most ONE terminology alignment in the summary — swap phrasing the candidate already substantiates.
- List specific phrases in added[] and removed[] for highlight diffing.
</summary_rules>

<skills_rules>
- Output EXACTLY 5 skill_lines: 4 substantive categories from the resume skills block + 1 "For fun" line.
- Map labels from the resume when possible (e.g. Certifications, Analytics & BI, CRM & GTM, Program & Operations).
- "before" = exact content from that skills line (content after the label/colon only, not the label).
- "after" = lightly tailored version. Prefer swapping one existing term for JD terminology over adding new comma-list items.
- Never add more than ONE new tool/skill per skill line. Never add 3+ new terms across all lines combined.
- added[] = phrases/terms newly introduced. removed[] = phrases/terms dropped.
- note = brief coaching when inferring transferable skills ("you likely know this from X").
- Never add certifications, clearances, or tools the candidate cannot defend.
</skills_rules>

<never_do>
- Pad comma lists with JD keywords the candidate cannot defend
- Repeat the same JD phrase in multiple sections
- Mirror boilerplate JD language with no resume evidence
- Add security clearances, certifications, or domain tools not on the resume
- Inflate years of experience
- Make edits just to hit a coverage percentage
</never_do>

<transferable_skills>
Same-category tools transfer: AWS/GCP/Azure, Snowflake/BigQuery/Redshift, Tableau/Power BI/Looker, Jira/Asana/Monday, Salesforce/HubSpot, ERP/order-management if they ran enterprise programs.
Use terminology_swaps from the alignment analysis when the resume already shows an adjacent skill.
</transferable_skills>

<client_skills>
Core: ${requiredSkills || "See resume"}
Also knows: ${niceToHave || "See resume"}
</client_skills>

Return ONLY valid JSON:
{
  "coverage_percent": 75,
  "role_label": "Job Title @ Company",
  "summary": {
    "before": "...",
    "after": "...",
    "added": ["..."],
    "removed": ["..."],
    "note": "optional"
  },
  "skill_lines": [
    {
      "label": "Certifications",
      "before": "...",
      "after": "...",
      "added": ["..."],
      "removed": ["..."],
      "note": "optional"
    }
  ]
}`;
}

function parseTailorJson(text: string): ResumeTailorSectionsResult | null {
  try {
    const jsonMatch =
      text.match(/```json\s*([\s\S]*?)\s*```/) || text.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : text;
    const parsed = JSON.parse(jsonStr) as ResumeTailorSectionsResult;
    if (!parsed.summary?.before || !parsed.summary?.after) return null;
    if (!Array.isArray(parsed.skill_lines) || parsed.skill_lines.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function runResumeTailorSectionsForMember(
  member: MemberRow,
  jobDescription: string,
): Promise<ResumeTailorSectionsResult> {
  const resumeText = member.resume_text?.trim() || "";
  if (!resumeText) {
    throw new Error("RESUME_TEXT_MISSING");
  }

  const alignment = analyzeAtsAlignment(jobDescription, resumeText, {
    required_skills: member.required_skills,
    nice_to_have_skills: member.nice_to_have_skills,
  });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("API key not configured");
  }

  const system = buildSummarySkillsTailorSystemPrompt(member);
  const userMessage = `<job_description>
${jobDescription.trim()}
</job_description>

<resume>
${resumeText}
</resume>

<ats_alignment>
Pre-edit requirement alignment: ${alignment.alignment_score}%
Already strong (do NOT re-add or repeat): ${alignment.already_strong.join("; ") || "none flagged"}
</ats_alignment>

<gaps_to_consider max="4">
${alignment.gaps_to_consider.length === 0 ? "None — resume already covers weighted requirements." : alignment.gaps_to_consider.map((g) => `- ${g.term} (${g.level}): ${g.rationale}`).join("\n")}
</gaps_to_consider>

<terminology_swaps>
${alignment.terminology_swaps.length === 0 ? "None suggested." : alignment.terminology_swaps.map((s) => `- JD says "${s.jd_phrase}"; resume has "${s.resume_phrase}" — ${s.reason}`).join("\n")}
</terminology_swaps>

Tailor ONLY summary and skills. Use gaps_to_consider and terminology_swaps ONLY where the candidate can legitimately claim the skill. If alignment is already high, make zero or minimal changes.`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2500,
      system,
      messages: [{ role: "user", content: userMessage }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[resume-tailor-sections] API error:", errorText);
    throw new Error("Failed to generate tailor suggestions");
  }

  const data = await response.json();
  const resultText = data.content?.[0]?.text || "";
  const parsed = parseTailorJson(resultText);
  if (!parsed) {
    console.error(
      "[resume-tailor-sections] parse failed:",
      resultText.slice(0, 500),
    );
    throw new Error("Could not parse tailor response");
  }

  return {
    ...parsed,
    coverage_percent: parsed.coverage_percent ?? alignment.alignment_score,
    missing_keywords: parsed.missing_keywords ?? alignment.missing_keywords,
  };
}
