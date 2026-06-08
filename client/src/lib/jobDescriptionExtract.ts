import {
  extractCompanyFromJobDescription,
  isPlaceholderIdentity,
  resolveApplicationIdentityFromFilter,
} from "@shared/applicationIdentity";

import type { JobFilterResult } from "@/lib/api";

export { extractCompanyFromJobDescription, isPlaceholderIdentity as isPlaceholderExtract } from "@shared/applicationIdentity";

export function companyFromFilterResult(
  filterResult: JobFilterResult | null,
  jobDescription: string,
): string {
  if (!filterResult) return "";
  const resolved = resolveApplicationIdentityFromFilter(
    filterResult,
    jobDescription,
  );
  return resolved?.company_name ?? "";
}

export function jobTitleFromFilterResult(
  filterResult: JobFilterResult | null,
): string {
  if (!filterResult) return "";
  return isPlaceholderIdentity(filterResult.job_title)
    ? ""
    : filterResult.job_title.trim();
}

export function manualEntryFromFilter(
  filterResult: JobFilterResult | null,
  jobDescription: string,
): { job_title: string; company_name: string; job_url: string } {
  return {
    job_title: jobTitleFromFilterResult(filterResult),
    company_name: companyFromFilterResult(filterResult, jobDescription),
    job_url: "",
  };
}
