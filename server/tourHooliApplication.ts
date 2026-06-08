import type { Application } from "@shared/schema";
import { memberStorage } from "./memberStorage";
import {
  hooliPresetPrepFields,
  isHooliCompanyName,
} from "@shared/hooliPrepDoc";

const HOOLI_COMPANY = "hooli";
export const TOUR_HOOLI_JOB_URL =
  "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)";

export function isTourHooliApplication(app: {
  company_name?: string | null;
}): boolean {
  return app.company_name?.toLowerCase() === HOOLI_COMPANY;
}

function hooliTimestamp(app: {
  created_at?: string | null;
  applied_at?: string | null;
}): number {
  const raw = app.created_at || app.applied_at;
  return raw ? new Date(raw).getTime() : 0;
}

/** Keep a single Hooli row — the tour submission should appear once in My applications. */
export function dedupeHooliApplications<
  T extends {
    id: string;
    company_name?: string | null;
    created_at?: string | null;
    applied_at?: string | null;
  },
>(apps: T[]): T[] {
  const hooli = apps.filter(isTourHooliApplication);
  if (hooli.length <= 1) return apps;

  const keeper = hooli.reduce((best, app) =>
    hooliTimestamp(app) > hooliTimestamp(best) ? app : best,
  );
  return [
    keeper,
    ...apps.filter((app) => !isTourHooliApplication(app)),
  ];
}

type UpsertTourHooliFields = {
  job_title?: string;
  job_url?: string;
  duration_seconds?: number;
  job_description?: string | null;
  client_gpt_answers?: unknown;
  source?: string;
};

/** One real Hooli application per member — create, update, or collapse duplicates. */
export async function upsertTourHooliApplication(
  memberId: string,
  fields: UpsertTourHooliFields = {},
): Promise<Application> {
  const { data } = await memberStorage.getApplicationsByMember(memberId, {
    limit: 100,
    dedupeHooli: false,
  });
  const hooliApps = data.filter(isTourHooliApplication);
  const sorted = [...hooliApps].sort(
    (a, b) => hooliTimestamp(b) - hooliTimestamp(a),
  );
  const keeper = sorted[0];

  for (const duplicate of sorted.slice(1)) {
    await memberStorage.deleteApplication(duplicate.id);
  }

  const payload = {
    job_title: fields.job_title?.trim() || "Head Dreamer",
    company_name: "Hooli",
    job_url: fields.job_url?.trim() || TOUR_HOOLI_JOB_URL,
    duration_seconds: fields.duration_seconds ?? 0,
    job_description: fields.job_description ?? null,
    client_gpt_answers: fields.client_gpt_answers ?? null,
    source: fields.source ?? "LinkedIn",
  };

  if (keeper) {
    const updated = await memberStorage.updateApplication(keeper.id, payload);
    if (!updated) throw new Error("Failed to update tour application");
    return updated;
  }

  return memberStorage.createApplication({
    member_id: memberId,
    ...payload,
    feed_job_id: -1,
    feed_source: "manual",
  });
}

/** @deprecated Prefer upsertTourHooliApplication */
export async function ensureTourHooliApplication(
  memberId: string,
): Promise<Application> {
  return upsertTourHooliApplication(memberId);
}

/** Seed the shared Hooli prep doc when an interview exists but prep was never saved. */
export async function ensureHooliInterviewPrepOnApplication(
  app: Application,
): Promise<Application> {
  if (!isHooliCompanyName(app.company_name)) return app;
  if (app.status?.toLowerCase() !== "interview") return app;
  if (app.prep_doc) return app;

  const updated = await memberStorage.updateApplication(
    app.id,
    hooliPresetPrepFields(),
  );
  return updated ?? app;
}

export async function ensureHooliInterviewPrepInList(
  apps: Application[],
): Promise<Application[]> {
  return Promise.all(apps.map((app) => ensureHooliInterviewPrepOnApplication(app)));
}
