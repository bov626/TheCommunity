/** Shared job-criteria → job-filter prompt helpers (client criteria page + filter service). */

export type JobCriteriaFilterInput = {
  target_job_titles?: string[];
  required_skills?: string[];
  nice_to_have_skills?: string[];
  exclude_keywords?: string[];
  years_of_experience?: number | null;
  seniority_levels?: string[];
  min_salary?: number | null;
  work_arrangements?: string[];
  job_work_authorization?: string;
  employment_types?: string[];
  max_travel_percent?: string;
  exclude_clearance_jobs?: boolean;
  holds_active_clearance?: boolean;
};

const WORK_ARRANGEMENT_LABELS: Record<string, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: "Full-time",
  contract: "Contract",
  part_time: "Part-time",
};

const TRAVEL_LABELS: Record<string, string> = {
  none: "None / 0%",
  "10": "Up to 10%",
  "25": "Up to 25%",
  "50": "Up to 50%",
  no_preference: "No preference",
};

function joinList(values: string[] | undefined, labels?: Record<string, string>): string {
  if (!values?.length) return "";
  return values.map((v) => labels?.[v] ?? v).join(", ");
}

function formatWorkArrangementRules(arrangements: string[] | undefined): string {
  if (!arrangements?.length) {
    return `Work Arrangement: No preference set — do NOT HARD_SKIP based on remote, hybrid, or on-site alone unless the role is an obvious mismatch with the candidate's target titles or profession.`;
  }
  const labels = arrangements.map((a) => WORK_ARRANGEMENT_LABELS[a] ?? a);
  const allowed = labels.join(", ");
  const rejected: string[] = [];
  if (!arrangements.includes("onsite") && !arrangements.includes("hybrid")) {
    rejected.push("on-site only", "relocation required", "in-office full-time with no remote option");
  }
  if (!arrangements.includes("remote") && !arrangements.includes("hybrid")) {
    rejected.push("fully remote-only when the candidate did not select Remote");
  }
  const rejectLine =
    rejected.length > 0
      ? `HARD_SKIP if the JD explicitly requires: ${rejected.join("; ")}.`
      : "Accept on-site, hybrid, and remote unless another rule applies.";
  return `Acceptable Work Arrangements: ${allowed}
${rejectLine}`;
}

function formatSponsorshipRules(jobWorkAuthorization: string | undefined): string {
  if (jobWorkAuthorization === "requires_sponsorship") {
    return `Visa Sponsorship: Candidate REQUIRES visa sponsorship — evaluate this FIRST before any other rule.
HARD_SKIP if the JD explicitly states any of: no visa sponsorship, unable to sponsor, must be authorized to work in the US without sponsorship, US citizens only, permanent residents only, no H-1B, sponsorship not available, or equivalent language that rules out employer sponsorship.`;
  }
  if (jobWorkAuthorization === "authorized") {
    return `Visa Sponsorship: Candidate is authorized to work and does not require sponsorship (do not skip solely for sponsorship language unless it clearly requires a status they cannot meet).`;
  }
  return `Visa Sponsorship: Not specified — do not HARD_SKIP based on sponsorship language alone.`;
}

function formatEmploymentTypeRules(types: string[] | undefined): string {
  if (!types?.length) {
    return `Employment Type: No preference set — do NOT HARD_SKIP based on full-time vs contract vs part-time alone.`;
  }
  const allowed = joinList(types, EMPLOYMENT_TYPE_LABELS);
  return `Allowed Employment Types: ${allowed}
HARD_SKIP only if the JD explicitly requires an employment type NOT in this list (e.g. contract-only role when candidate only selected Full-time, or full-time W2-only when candidate only selected Contract).`;
}

function formatClearanceRules(
  excludeClearanceJobs: boolean | undefined,
  holdsActiveClearance: boolean | undefined,
): string {
  if (holdsActiveClearance) {
    return `Security Clearance: Candidate holds an active clearance and is open to clearance-required roles. Do NOT skip jobs that require or prefer an active clearance.`;
  }
  if (excludeClearanceJobs !== false) {
    return `Security Clearance: Candidate does NOT want clearance-required roles (exclude is ON).
HARD_SKIP if the JD explicitly requires an active or eligible security clearance (e.g. Secret, Top Secret, TS/SCI, clearance required, must be able to obtain/maintain clearance) as a condition of employment.
Do NOT skip vague mentions of "background check" or generic compliance screening — only explicit clearance requirements.`;
  }
  return `Security Clearance: Candidate is open to clearance-required roles.`;
}

function formatTravelRules(maxTravelPercent: string | undefined): string {
  if (!maxTravelPercent || maxTravelPercent === "no_preference") {
    return `Travel: No preference — do not HARD_SKIP for travel alone unless it is extreme (e.g. 75%+ constant travel) and clearly incompatible with a typical job search.`;
  }
  const label = TRAVEL_LABELS[maxTravelPercent] ?? maxTravelPercent;
  return `Maximum Acceptable Travel: ${label}
HARD_SKIP if the JD explicitly requires regular travel above this limit (e.g. 50%+ travel when candidate max is 10%). Light/occasional travel is OK.`;
}

export function buildClientCriteriaBlock(member: JobCriteriaFilterInput): string {
  const criteria = {
    target_job_titles: member.target_job_titles?.join(", ") || "",
    required_skills: member.required_skills?.join(", ") || "",
    nice_to_have_skills: member.nice_to_have_skills?.join(", ") || "",
    years_of_experience: member.years_of_experience ?? "",
    seniority_level: member.seniority_levels?.join(", ") || "",
    exclude_keywords: member.exclude_keywords?.join(", ") || "",
    min_salary: member.min_salary || "",
  };

  return `<client_criteria>
Target Job Titles: ${criteria.target_job_titles || "Not specified"}
Preferred Skills: ${criteria.required_skills || ""}
Nice-to-Have Skills: ${criteria.nice_to_have_skills || ""}
Years of Experience: ${criteria.years_of_experience || "Not specified"}
Seniority Levels: ${criteria.seniority_level || "Not specified"}
Exclude Keywords: ${criteria.exclude_keywords || ""}
Minimum Acceptable Salary: ${criteria.min_salary ? `$${Number(criteria.min_salary).toLocaleString()}` : "Not specified"}

${formatSponsorshipRules(member.job_work_authorization)}

${formatEmploymentTypeRules(member.employment_types)}

${formatWorkArrangementRules(member.work_arrangements)}

${formatClearanceRules(member.exclude_clearance_jobs, member.holds_active_clearance)}

${formatTravelRules(member.max_travel_percent)}

NOTE: "Preferred Skills" are tools the candidate WANTS to work with, not hard requirements. If the JD is in the same field and the candidate's resume shows they can do the work, do NOT skip just because the JD lists different tools, platforms, or vendors.
NOTE: Company size preferences are NOT used — ignore company size in the JD.
</client_criteria>`;
}

export function buildJobFilterPrompt(
  member: JobCriteriaFilterInput,
  resumeText: string,
  jobDescription: string,
): string {
  const criteriaBlock = buildClientCriteriaBlock(member);

  return `You are a job screening filter for a reverse recruiting service. You review job descriptions against candidate profiles to identify OBVIOUS mismatches that would waste everyone's time.

Your job is to filter garbage, not make close calls. When in doubt, say CONTINUE. The next stage will do deeper analysis.

IMPORTANT: If the JD is in a non-English language, mentally translate it first, then evaluate.
IMPORTANT: Always provide a reason for your decision, even for CONTINUE.
IMPORTANT: For "company" and "job_title", extract the hiring employer and role from the job description text — not from the candidate profile. Look at the posting header, "About [Company]", "Company:", employer lines, and the role title line. Never return "Unknown" or "Not specified" if the JD names the employer; use the actual company name.

<evaluation_order>
Apply rules in this order. The first clear HARD_SKIP wins:
1. Visa sponsorship (only when candidate requires sponsorship)
2. Employment type (only when candidate specified allowed types)
3. Work arrangement (only when candidate specified acceptable arrangements)
4. Security clearance (only when candidate excludes clearance jobs)
5. Exclude keywords and remaining hard-skip rules below
</evaluation_order>

${criteriaBlock}

<resume>
${resumeText}
</resume>

<hard_skip_criteria>
Return HARD_SKIP only when there is an OBVIOUS, OBJECTIVE mismatch.

1. EXCLUDE KEYWORD MATCH - If JD contains any exclude keywords → HARD_SKIP (skip_category: exclude_keyword)
2. COMPLETELY DIFFERENT PROFESSION → HARD_SKIP (skip_category: profession)
3. HARD REQUIREMENTS THEY CANNOT MEET (licenses, certifications they clearly lack) → HARD_SKIP
4. EXPERIENCE MISMATCH — DO NOT SKIP FOR EXPERIENCE. Extract jd_required_years only. Never HARD_SKIP with skip_category "experience".
5. FUNDAMENTALLY DIFFERENT JOB FUNCTION → HARD_SKIP (skip_category: function)
6. SPECIALIST ROLE VS GENERALIST EXPERIENCE → HARD_SKIP when obvious (skip_category: specialist)
7. DOMAIN/INDUSTRY CREDENTIALS - Only skip if the JD requires specific domain credentials that take years to acquire (skip_category: domain)

CRITICAL: DEFAULT TO CONTINUE. Only HARD_SKIP for OBVIOUS mismatches.
</hard_skip_criteria>

<output_format>
Return ONLY valid JSON:
{
  "decision": "HARD_SKIP" or "CONTINUE",
  "match_strength": "strong" | "moderate" | "weak" | "none",
  "company": "extracted company name",
  "job_title": "extracted job title",
  "reason": "1-2 sentences explaining the decision",
  "skip_category": "sponsorship | employment_type | work_arrangement | clearance | exclude_keyword | profession | license | certification | experience | seniority | function | specialist | domain | none",
  "jd_required_years": number or null
}
</output_format>

<job_description>
${jobDescription}
</job_description>`;
}
