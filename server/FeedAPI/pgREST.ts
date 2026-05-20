import 'dotenv/config'
import pRetry from 'p-retry'

import type {
  Merge,
  JobDataRow,
  JobDataAIRow,
  IngestResultsRow,
  JobApplicationRow,
  ApplicationStatusCode,
  JobDataAICompensationSQLEntitySimplified,
  CanonicalJobsRow,
} from './models'

import {
  ApplicationStatus as ApplicationStatusEnum
} from './models'

export const ApplicationStatus = ApplicationStatusEnum

export type CanonicalJobsRowREST = Merge<CanonicalJobsRow, {
  id: number,
}>

export type IngestResultsRowREST = Merge<IngestResultsRow, {
  ingest_id: number,
  data_id: number,
}>

export type JobDataRowREST = Merge<JobDataRow, {
  id: number,
  canonical_job_id: number,
  pipeline_id: number,
}>

export type AppliedJobDataPoint = Pick<JobDataRow,
    "id"
  | "title"
  | "company"
  | "company_logo"
  | "job_location"
  | "source_url"
  | "apply_url"
  | "posted_day"
>

export type CanonicalJobFeedItem = {
  canonical_job_id: string,
}

export type AppliedJob = CanonicalJobFeedItem & {
  applier_id: string,
  job_data_points: AppliedJobDataPoint[],
  created_at: Date,
  updated_at: Date,
  status: string,
  applied_date: Date,
  duration_seconds: number,
  followup_status: String,
  followup_created_at: Date
}

export type ApplierQueueJobDataPoint = Pick<JobDataRow,
    "id"
  | "title"
  | "company"
  | "company_logo"
  | "job_location"
  | "source_url"
  | "apply_url"
  | "posted_day"
> & {
  data_by_user: {
    user_id: string,
    match_strength: string,
    optimized_resume_pdf: string,
  }[]
} & Pick<JobDataAIRow,
    "ai_location"
  | "ai_time_commitment"
  | "ai_jd_company_name"
  | "ai_jd_company_name_match"
>  & {
  ai_compensation: JobDataAICompensationSQLEntitySimplified[]
}

export type ApplierJobQueueItem = CanonicalJobFeedItem & {
  job_data_points: ApplierQueueJobDataPoint[],
  admin_note?: string
}


export async function pgREST(endpoint: string, params: Record<string, any>) {
  const body = JSON.stringify(params)
  return await pRetry(async() => {
    const res = await fetch(`https://p01--jobindex-postgrest--54lkjbzvq5q4.code.run/rpc${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.FEED_AUTH_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body,
    });
    if(!res.ok) {
      let details: unknown;
      const contentType = res.headers.get("content-type") ?? "";
      try { details = contentType.includes("application/json") ? await res.json() : await res.text(); }
      catch { details = undefined; }
      throw new Error(`FeedAPI pgREST error on ${endpoint}:\nError: ${res.status} ${res.statusText}` +
        (details ? `: ${typeof details === "string" ? details : JSON.stringify(details)}` : ""))
        + `\nBody: ${body}`
    }

    return await res.json()
  }, {
    retries: 4,
    minTimeout: 50,
    factor: 3
  })
}

export async function applied_jobs({
  applier_id, user_id,
  age_hours, within_hours,
  status_filter, followup_status_filter
}: {
  applier_id?: string,
  user_id?: string,
  age_hours?: number,
  within_hours?: number,
  status_filter?: number[],
  followup_status_filter?: string[],
}): Promise<AppliedJob[]> {
  return await pgREST('/applied_jobs', {
    applier: applier_id,
    // user: user_id,\
    age_hours,
    within_hours,
    status_filter,
    followup_status_filter
  }) as AppliedJob[]
}

export async function applier_jobs_queue({
  applier_id
}: {
  applier_id?: string,
}): Promise<ApplierJobQueueItem[]> {
  return await pgREST('/applier_jobs_queue', {
    applier: applier_id,
  }) as ApplierJobQueueItem[]
}

export async function user_unassigned_jobs_feed({ user_id, top }: {
  user_id: string,
  top: number,
}): Promise<CanonicalJobFeedItem[]> {
  return await pgREST('/user_unassigned_jobs_feed', {
    user: user_id,
    top
  }) as CanonicalJobFeedItem[]
}




export type FlaggedJobItem = CanonicalJobFeedItem & {
  applier_id: string,
  canonical_job_id: number,
  created_at: Date,
  comment: string,
  status: string,
  resolved_at?: Date,
  resolution_note?: string,
}

export async function set_job_flag({ applier_id, canonical_job_id, comment }: {
  applier_id: string,
  canonical_job_id: number,
  comment?: string | null
}): Promise<FlaggedJobItem[]> {
  return await pgREST('/set_job_flag', {
    applier: applier_id,
    job: canonical_job_id,
    comment,
  }) as FlaggedJobItem[]
}

export async function set_job_flag_resolved({ applier_id, canonical_job_id, note }: {
  applier_id: string,
  canonical_job_id: number,
  note?: string | null
}): Promise<FlaggedJobItem[]> {
  return await pgREST('/set_job_flag_resolved', {
    applier: applier_id,
    job: canonical_job_id,
    note,
  }) as FlaggedJobItem[]
}




export async function set_application({
  applier_id,
  user_id,
  canonical_job_id,
  status,
  duration_seconds,
  application_data_id,
  applied_date,
}: {
  applier_id: string,
  user_id: string,
  canonical_job_id: number,
  status: ApplicationStatusCode,
  duration_seconds?: number | null,
  application_data_id?: string | null,
  applied_date?: Date | null,
}): Promise<JobApplicationRow> {
  return await pgREST('/set_application', {
    applier: applier_id,
    user: user_id,
    job: canonical_job_id,
    status,
    duration_seconds,
    application_data_id,
    applied_date,
  }) as JobApplicationRow
}





export type ManualEntryResult = {
  canonical_job: CanonicalJobsRowREST,
  job_data: JobDataRowREST,
  ingest_result: IngestResultsRowREST,
  created_job_data: boolean,
  created_canonical: boolean,
  created_ingest_result: boolean,
}

export async function manual_ingest({
  user_id,
  title, company, link, job_description,
  summary,
  apply_url, apply_domain,
  location,
  company_url,
  posted_time,
  posted_day,
  compensation_raw,
  pipeline_item_data,
}: {
  user_id: string,
  title: string,
  company: string,
  link: string,
  job_description: string,
  summary?: string | null,
  apply_url?: string | null,
  apply_domain?: string | null,
  location?: string | null,
  company_url?: string | null,
  posted_time?: string | null,
  posted_day?: string | null,
  compensation_raw?: string | null,
  pipeline_item_data?: object | null,
}): Promise<ManualEntryResult> {
  return (await pgREST('/manual_ingest', {
    user: user_id,
    title, company, link, job_description,
    summary,
    apply_url, apply_domain,
    location,
    company_url,
    posted_time,
    posted_day,
    compensation_raw,
    pipeline_item_data,
  }))[0] as ManualEntryResult
}
