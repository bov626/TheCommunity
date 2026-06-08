import { isGarageResumeDocument } from "./memberDocumentValidation";

export const JOB_CRITERIA_REQUIRED_MSG = "Please add job criteria.";
export const RESUME_REQUIRED_MSG =
  "Please upload a resume — it helps the filter work better.";

type JobCriteriaLike = {
  job_criteria_signoff?: boolean;
  target_job_titles?: string[];
};

type ResumeDocLike = {
  document_type?: string;
  file_name?: string | null;
  object_path?: string | null;
  file_url?: string | null;
};

export function memberHasJobCriteria(member: JobCriteriaLike): boolean {
  if (member.job_criteria_signoff) return true;
  const titles = member.target_job_titles ?? [];
  return titles.some((t) => String(t).trim().length > 0);
}

/** True only when a resume file exists in Garage (member_documents). */
export function memberHasResumeUploaded(
  documents?: ResumeDocLike[],
): boolean {
  return documents?.some((d) => isGarageResumeDocument(d)) ?? false;
}

export type ApplyGateResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

export function validateMemberCanFilter(
  member: JobCriteriaLike,
  documents?: ResumeDocLike[],
): ApplyGateResult {
  if (!memberHasJobCriteria(member)) {
    return { ok: false, error: JOB_CRITERIA_REQUIRED_MSG, status: 400 };
  }
  if (!memberHasResumeUploaded(documents)) {
    return { ok: false, error: RESUME_REQUIRED_MSG, status: 400 };
  }
  return { ok: true };
}
