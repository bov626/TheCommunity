export type Merge<A, B> = Omit<A, keyof B> & B;

export type CanonicalJobsRow = {
  id: string,
  created_at: Date,
  updated_at: Date,
  canonical_apply_url?: string,
  canonical_company_name?: string,
  canonical_job_title: string,
}

export type JobData = {
  title: string,
  company: string,
  source_url: string,
  apply_url?: string | null,
  apply_domain?: string | null,
  company_url?: string | null,
  company_logo?: string | null,
  job_location?: string | null,
  job_description?: string | null,
  summary?: string | null,
  posted_time?: string | null,
  posted_day?: string | null,
  compensation_raw?: string | null,
  pipeline_item_data: object,
}

export type JobDataIngest = JobData & {
  pipeline_id: number,
  ingestID: number,
}

export type JobDataRow = Merge<
  {
    id: string,
    canonical_job_id?: string,
    jd_hash?: Buffer,
    created_at: Date,
    updated_at: Date,
    pipeline_id: string,
  } & JobData,
  {
    posted_time?: Date | null,
    posted_day?: Date | null,
  }
>

export type IngestResultsRow = {
  ingest_id: string,
  data_id: string, // job_data_id
  created_at: Date,
  updated_at: Date,
}

export type JobDataVectorsRow = {
  id: string, // job_data_id
  title?: string,
  company?: string,
  job_description?: string,
  jd_hash?: Buffer,
  embeddings_model: string,
}

export type JobDataAIRow = {
  job_data_id: string,
  created_at: Date,
  updated_at: Date,
  ai_normalized_company_name?: string,
  ai_normalized_job_title?: string,
  raw_ai_enrichment?: any,
  ai_location?: string,
  ai_time_commitment?: string,
  ai_jd_company_name?: string,
  ai_jd_company_name_match?: boolean,
}

export type JobDataAICompensationSQLEntitySimplified = {
  compensation_type?: string,
  unit_type?: string,
  unit?: string,
  one_value?: string,
  min_value?: string,
  max_value?: string,
}

export type JobDataAICompensationSQLEntity = JobDataAICompensationSQLEntitySimplified & {
  usd_one_value?: string,
  usd_min_value?: string,
  usd_max_value?: string,
  usd_yearly_one_value?: string,
  usd_yearly_min_value?: string,
  usd_yearly_max_value?: string,
}

export type JobDataAICompensationRow = {
  id: string,
  job_data_id: string,
  created_at: Date,
  updated_at: Date,
} & JobDataAICompensationSQLEntity

export type WilsonsAIFilterRow = {
  job_data_id: string,
  user_id: string;
  created_at: Date,
  updated_at: Date,
  company?: string,
  job_title?: string,
  decision?: string,
  match_strength?: string,
  skip_category?: string,
  reason?: string,
  jd_hash?: Buffer,
}

export type ResumeDataRow = {
  id: string,
  user_id: string,
  created_at: Date,
  updated_at: Date,
  name: string,
  resume_data: any,
  template_id: string,
}

export type AIOptimizedResumeRow = {
  id: string,
  user_id: string,
  job_data_id: string,
  created_at: Date,
  updated_at: Date,
  pdf_link: string,
  resume_data: any,
  jd_hash?: Buffer,
  generator_version: string,
  resume_data_id: string,
}

export type CriteriaRow = {
  user_id: string;
  criteria: any,
}

export type UserData = {
  user_criteria: CriteriaRow;
  user_resume_data: ResumeDataRow;
}

export type UserAIData = {
  wilsons_ai_filter?: WilsonsAIFilterRow;
  ai_resume?: AIOptimizedResumeRow;
};

export type ComputedData = {
  job_data_vectors?: JobDataVectorsRow;
  job_data_ai?: JobDataAIRow;
  job_data_ai_compensation: JobDataAICompensationRow[];
  users_ai_data: { [user_id: string]: UserAIData };
};

export type JobDataContext = {
  canonical_job?: CanonicalJobsRow,
  computed_data: ComputedData,
}

export type PipelineStepError = {
  step: string,
  sqlstate: any,
  message: any,
}

type ValueOf<T> = T[keyof T];

export const ApplicationStatus = {
  "applied": 1,
  "interview": 2,
  "offer": 3,
  "rejected": 4,
} as const

export type ApplicationStatusCode = ValueOf<typeof ApplicationStatus>

export type JobApplicationRow = {
  applier_id: string,
  canonical_job_id: number,
  created_at: Date,
  updated_at: Date,
  status: ApplicationStatusCode,
  applied_date: Date,
  duration_seconds: number,
  followup_status: string,
  followup_created_at: Date,
  application_data_id: string,
}

