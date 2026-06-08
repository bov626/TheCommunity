/** Job criteria option values — stored on member/client records. */

export const MAX_TARGET_JOB_TITLES = 10;

export const WORK_ARRANGEMENT_OPTIONS = [
  { value: "onsite", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
] as const;

export const JOB_WORK_AUTHORIZATION_OPTIONS = [
  { value: "authorized", label: "Authorized" },
  { value: "requires_sponsorship", label: "Require visa sponsorship" },
] as const;

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: "full_time", label: "Full-time" },
  { value: "contract", label: "Contract" },
  { value: "part_time", label: "Part-time" },
] as const;

export const MAX_TRAVEL_OPTIONS = [
  { value: "none", label: "None / 0%" },
  { value: "10", label: "Up to 10%" },
  { value: "25", label: "Up to 25%" },
  { value: "50", label: "Up to 50%" },
  { value: "no_preference", label: "No preference" },
] as const;

export const COMPANY_SIZE_OPTIONS = [
  { value: "startup", label: "Startup (1–50)" },
  { value: "small", label: "Small (51–200)" },
  { value: "mid", label: "Mid (201–1k)" },
  { value: "enterprise", label: "Enterprise (1k+)" },
] as const;

export const VALID_COMPANY_SIZES = COMPANY_SIZE_OPTIONS.map((o) => o.value);

export function labelForOption(
  options: readonly { value: string; label: string }[],
  value: string,
): string {
  return options.find((o) => o.value === value)?.label ?? value;
}
