import { resolveApplicationIdentityFromFilter } from "@shared/applicationIdentity";
import type { JobFilterResult } from "./jobFilterService";
import { memberStorage } from "./memberStorage";

export type DuplicateApplicationMatch = {
  id: string;
  job_title: string;
  company_name: string;
  applied_at: string | null;
  applied_date: string | null;
};

type FilterIdentityInput = {
  job_title?: string | null;
  company?: string | null;
};

function formatAppliedLabel(match: DuplicateApplicationMatch): string {
  const raw = match.applied_at ?? match.applied_date ?? null;
  if (!raw) return "previously";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "previously";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export async function findDuplicateApplication(
  memberId: string,
  filterResult: FilterIdentityInput,
  jobDescription: string,
): Promise<DuplicateApplicationMatch | null> {
  const identity = resolveApplicationIdentityFromFilter(
    filterResult,
    jobDescription,
  );
  if (!identity) return null;

  return memberStorage.findApplicationByCompanyAndTitle(
    memberId,
    identity.company_name,
    identity.job_title,
  );
}

export async function applyDuplicateCheckToFilterResult(
  memberId: string,
  filterResult: JobFilterResult,
  jobDescription: string,
): Promise<JobFilterResult> {
  if (filterResult.decision !== "CONTINUE") return filterResult;

  const duplicate = await findDuplicateApplication(
    memberId,
    filterResult,
    jobDescription,
  );
  if (!duplicate) return filterResult;

  const when = formatAppliedLabel(duplicate);
  return {
    ...filterResult,
    decision: "HARD_SKIP",
    match_strength: "none",
    skip_category: "duplicate",
    reason: `You already applied to ${duplicate.job_title} at ${duplicate.company_name} (${when}).`,
    duplicate_of: {
      id: duplicate.id,
      job_title: duplicate.job_title,
      company_name: duplicate.company_name,
      applied_at: duplicate.applied_at,
      applied_date: duplicate.applied_date,
    },
  };
}
