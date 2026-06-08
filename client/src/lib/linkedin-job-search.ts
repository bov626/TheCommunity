/**
 * Build LinkedIn Jobs searches from job criteria.
 *
 * - **Keywords** — job titles (OR) plus NOT exclusions only. Keeps the boolean
 *   string broad enough to return results.
 * - **URL filters** — workplace, job type, and experience use LinkedIn's native
 *   filter params (f_WT, f_JT, f_E). That is how the sidebar filters work.
 */

export type LinkedInSearchInput = {
  targetJobTitles: string[];
  workArrangements?: string[];
  employmentTypes?: string[];
  seniorityLevels?: string[];
  excludeKeywords?: string[];
  excludeClearanceJobs?: boolean;
};

export type LinkedInSearchResult = {
  /** Boolean string for titles + exclusions (also embedded in the URL). */
  keywords: string;
  /** LinkedIn Jobs URL with keywords and sidebar filters pre-applied. */
  url: string;
  /** Human-readable summary of URL filters for UI copy. */
  activeFilters: string[];
};

const WORK_ARRANGEMENT_TO_F_WT: Record<string, string> = {
  onsite: "1",
  remote: "2",
  hybrid: "3",
};

const WORK_ARRANGEMENT_LABELS: Record<string, string> = {
  onsite: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
};

const EMPLOYMENT_TO_F_JT: Record<string, string> = {
  full_time: "F",
  part_time: "P",
  contract: "C",
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
};

/** LinkedIn experience level codes (Jobs filter). */
const SENIORITY_TO_F_E: Record<string, string> = {
  entry: "2",
  mid: "4",
  senior: "4",
  lead: "4",
  director: "5",
  executive: "6",
};

const SENIORITY_LABELS: Record<string, string> = {
  entry: "Entry level",
  mid: "Mid-Senior level",
  senior: "Mid-Senior level",
  lead: "Mid-Senior level",
  director: "Director",
  executive: "Executive",
};

const DEFAULT_CLEARANCE_EXCLUSIONS = [
  "clearance",
  "TS/SCI",
  "security clearance",
];

function quotePhrase(text: string): string {
  const cleaned = text.trim().replace(/"/g, "");
  if (!cleaned) return "";
  if (/\s/.test(cleaned)) return `"${cleaned}"`;
  return cleaned;
}

function buildOrClause(terms: string[]): string {
  const unique = [...new Set(terms.map((t) => t.trim()).filter(Boolean))];
  if (unique.length === 0) return "";
  if (unique.length === 1) return quotePhrase(unique[0]);
  return `(${unique.map(quotePhrase).join(" OR ")})`;
}

function buildNotClause(terms: string[]): string {
  const unique = [...new Set(terms.map((t) => t.trim()).filter(Boolean))];
  return unique
    .map((term) => {
      if (/\s/.test(term)) return `NOT ${quotePhrase(term)}`;
      return `NOT ${term}`;
    })
    .join(" ");
}

function uniqueMappedValues<T extends string>(
  keys: string[],
  map: Record<string, T>,
): T[] {
  return [...new Set(keys.map((k) => map[k]).filter(Boolean))];
}

function uniqueMappedLabels(
  keys: string[],
  map: Record<string, string>,
): string[] {
  return [...new Set(keys.map((k) => map[k]).filter(Boolean))];
}

export function buildLinkedInJobSearch(
  input: LinkedInSearchInput,
): LinkedInSearchResult {
  const titles = (input.targetJobTitles ?? []).slice(0, 10);
  const titleClause = buildOrClause(titles);

  const excludeTerms = [...(input.excludeKeywords ?? [])];
  if (input.excludeClearanceJobs !== false) {
    for (const term of DEFAULT_CLEARANCE_EXCLUSIONS) {
      if (!excludeTerms.some((e) => e.toLowerCase() === term.toLowerCase())) {
        excludeTerms.push(term);
      }
    }
  }

  const notClause = buildNotClause(excludeTerms);
  const keywords = [titleClause, notClause].filter(Boolean).join(" ").trim();

  const params = new URLSearchParams();
  if (keywords) params.set("keywords", keywords);

  const activeFilters: string[] = [];

  const workTypes = uniqueMappedValues(
    input.workArrangements ?? [],
    WORK_ARRANGEMENT_TO_F_WT,
  );
  if (workTypes.length > 0) {
    params.set("f_WT", workTypes.join(","));
    activeFilters.push(
      ...uniqueMappedLabels(
        input.workArrangements ?? [],
        WORK_ARRANGEMENT_LABELS,
      ),
    );
  }

  const jobTypes = uniqueMappedValues(
    input.employmentTypes ?? [],
    EMPLOYMENT_TO_F_JT,
  );
  if (jobTypes.length > 0) {
    params.set("f_JT", jobTypes.join(","));
    activeFilters.push(
      ...uniqueMappedLabels(input.employmentTypes ?? [], EMPLOYMENT_LABELS),
    );
  }

  const expLevels = uniqueMappedValues(
    input.seniorityLevels ?? [],
    SENIORITY_TO_F_E,
  );
  if (expLevels.length > 0) {
    params.set("f_E", expLevels.join(","));
    activeFilters.push(
      ...uniqueMappedLabels(input.seniorityLevels ?? [], SENIORITY_LABELS),
    );
  }

  params.set("sortBy", "DD");

  const url = `https://www.linkedin.com/jobs/search/?${params.toString()}`;

  return { keywords, url, activeFilters };
}

/** Criteria saved on test1@jumpseatcommunity.com (demo reference). */
export const TEST_ACCOUNT_LINKEDIN_CRITERIA: LinkedInSearchInput = {
  targetJobTitles: ["Senior product manager", "Project manager"],
  workArrangements: ["remote"],
  employmentTypes: ["full_time"],
  seniorityLevels: ["mid", "entry"],
  excludeKeywords: [],
  excludeClearanceJobs: true,
};

export function buildTestAccountLinkedInSearch(): LinkedInSearchResult {
  return buildLinkedInJobSearch(TEST_ACCOUNT_LINKEDIN_CRITERIA);
}
