/** Shared company/title normalization for duplicate application detection. */

const PLACEHOLDER_VALUES = new Set([
  "",
  "unknown",
  "not specified",
  "n/a",
  "na",
  "none",
  "company",
  "company name",
  "tbd",
]);

const COMPANY_SUFFIX_PATTERN =
  /\s+(incorporated|inc|llc|l\.l\.c|corp|corporation|co|company|ltd|limited|plc)\.?$/i;

export function isPlaceholderIdentity(value: string | undefined | null): boolean {
  return PLACEHOLDER_VALUES.has(String(value ?? "").trim().toLowerCase());
}

export function normalizeCompanyName(raw: string): string {
  let s = raw.trim().toLowerCase().replace(/\s+/g, " ");
  s = s.replace(/\s+not specified$/i, "").trim();
  s = s.replace(/[.,'’]/g, "");
  while (COMPANY_SUFFIX_PATTERN.test(s)) {
    s = s.replace(COMPANY_SUFFIX_PATTERN, "").trim();
  }
  return s;
}

export function normalizeJobTitle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.,'’]/g, "");
}

export function applicationIdentityMatches(
  a: { company_name: string; job_title: string },
  b: { company_name: string; job_title: string },
): boolean {
  const companyA = normalizeCompanyName(a.company_name);
  const companyB = normalizeCompanyName(b.company_name);
  const titleA = normalizeJobTitle(a.job_title);
  const titleB = normalizeJobTitle(b.job_title);
  if (!companyA || !companyB || !titleA || !titleB) return false;
  return companyA === companyB && titleA === titleB;
}

/** Best-effort company from pasted JD when the filter omits or genericizes it. */
export function extractCompanyFromJobDescription(jd: string): string | null {
  const text = jd.trim();
  if (!text) return null;

  const patterns: RegExp[] = [
    /(?:^|\n)\s*(?:company|employer|organization|hiring company)\s*:\s*([^\n|•]+)/i,
    /(?:^|\n)\s*(?:about|join)\s+([A-Z][A-Za-z0-9&.,'’\-\s]{2,60}?)(?:\s*[\n,.]|\s+is\s|\s+are\s)/im,
    /(?:posted by|hiring at|opportunity at)\s+([^\n,]{2,70})/i,
    /(?:^|\n)\s*at\s+([A-Z][A-Za-z0-9&.,'’\-\s]{2,60}?)(?:\s*[\n|•]|\s*[-–—]\s|\s+is\s)/m,
    /^([A-Z][A-Za-z0-9&.,'’\-\s]{2,55}?)\s*[|•·]\s/m,
    /(?:^|\n)\s*([A-Z][A-Za-z0-9&.,'’\-\s]{2,55}?)\s+is\s+(?:hiring|looking for|seeking)/im,
  ];

  for (const re of patterns) {
    const match = text.match(re);
    const raw = match?.[1]?.trim().replace(/\s+/g, " ");
    if (!raw || raw.length < 2 || raw.length > 80) continue;
    if (isPlaceholderIdentity(raw)) continue;
    return raw;
  }

  return null;
}

export type FilterIdentityInput = {
  job_title?: string | null;
  company?: string | null;
};

/** Same title/company resolution used when pre-filling the apply wizard. */
export function resolveApplicationIdentityFromFilter(
  filterResult: FilterIdentityInput,
  jobDescription: string,
): { job_title: string; company_name: string } | null {
  let job_title = filterResult.job_title?.trim() ?? "";
  let company_name = filterResult.company?.trim() ?? "";

  if (isPlaceholderIdentity(job_title)) job_title = "";
  if (isPlaceholderIdentity(company_name)) company_name = "";

  if (!company_name) {
    company_name = extractCompanyFromJobDescription(jobDescription) ?? "";
  }

  if (!job_title || !company_name) return null;
  return { job_title, company_name };
}
