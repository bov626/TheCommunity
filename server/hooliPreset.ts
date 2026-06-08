/** Easter-egg interview every member sees — even with zero real applications. */

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000).toISOString();
}

export function createHooliApplication(memberId: string) {
  const applied = daysAgo(8);
  return {
    id: `app-hooli-${memberId.slice(0, 8)}`,
    member_id: memberId,
    applier_id: memberId,
    client_id: memberId,
    status: "applied",
    feed_job_id: -1,
    feed_source: "manual",
    job_title: "Head Dreamer",
    company_name: "Hooli",
    job_url: "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)",
    source: "Referral",
    applied_at: applied,
    applied_date: applied.split("T")[0],
    created_at: applied,
    duration_seconds: 355,
    job_description:
      "Lead product for the middle-out compression platform.",
    prep_doc: null,
    prep_doc_reviewed_at: null,
  };
}

export function ensureHooliApplication<T extends { company_name?: string }>(
  apps: T[],
  memberId: string,
): T[] {
  if (apps.some((a) => a.company_name?.toLowerCase() === "hooli")) {
    return apps;
  }
  return [createHooliApplication(memberId) as T, ...apps];
}
