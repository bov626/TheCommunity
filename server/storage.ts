import type {
  Client,
  Application,
  Interview,
  Job,
  Applier,
  InsertClient,
  UpdateClient,
  InsertApplier,
  UpdateApplier,
  InsertApplication,
  InsertInterview,
  ClientDocument,
  InsertClientDocument,
  JobCriteriaSample,
  InsertJobCriteriaSample,
  UpdateJobCriteriaSample,
  ClientJobResponse,
  InsertClientJobResponse,
  ApplierJobSession,
  InsertApplierJobSession,
  UpdateApplierJobSession,
  FlaggedApplication,
  InsertFlaggedApplication,
  UpdateFlaggedApplication,
  ApplierEarning,
  InsertApplierEarning,
  UpdateApplierEarning,
  ApplierNotification,
  NotificationType,
  Trainee,
  InsertTrainee,
  UpdateTrainee,
  TrainingProgressRecord,
  TestSubmission,
} from "@shared/schema";
import { supabase } from "./supabase";

export interface IStorage {
  // Client operations
  getClients(): Promise<Client[]>;
  getClient(id: string): Promise<Client | null>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, updates: UpdateClient): Promise<Client | null>;
  getClientCaptainLogStats(
    clientId: string,
    weekStartIso: string,
    weekEndIso: string,
  ): Promise<{
    applicationsThisWeek: number;
    totalApplications: number;
    interviews: number;
    rejections: number;
  }>;

  // Application operations
  getApplications(): Promise<Application[]>;
  getApplicationsSummary(opts?: { applierId?: string; since?: string }): Promise<
    Pick<
      Application,
      | "id"
      | "client_id"
      | "applier_id"
      | "applied_at"
      | "applied_date"
      | "created_at"
      | "status"
      | "status_updated_at"
      | "qa_status"
      | "duration_seconds"
    >[]
  >;
  getApplicationsByClient(
    clientId: string,
    opts?: { page?: number; limit?: number; search?: string; applierId?: string },
  ): Promise<{ data: Application[]; total: number; interviews: number; offers: number }>;
  /** Admin list: all applications (optional applier filter), SQL pagination — not full-table fetch */
  getApplicationsAdminPaginated(opts: {
    page: number;
    limit: number;
    applierId?: string;
    /** Company + job title only (same token rules as getApplicationsByClient) */
    search?: string;
  }): Promise<{
    data: Application[];
    /** Row count matching search + applier (for pagination) */
    total: number;
    /** Row count matching applier only (stats card; unchanged when searching) */
    scope_total: number;
    interviews: number;
    offers: number;
    applied: number;
  }>;
  getApplicationsByApplier(applierId: string): Promise<Application[]>;
  getApplication(id: string): Promise<Application | null>;
  createApplication(application: InsertApplication): Promise<Application>;
  updateApplication(
    id: string,
    updates: Partial<Application>,
  ): Promise<Application | null>;

  // Interview operations
  getInterviews(): Promise<Interview[]>;
  getInterviewsByClient(clientId: string): Promise<Interview[]>;
  getInterviewsCreatedSince(since: string): Promise<Interview[]>;
  markInterviewsDigestSent(interviewIds: string[]): Promise<void>;
  getInterviewByApplicationId(applicationId: string): Promise<Interview | null>;
  markInterviewPrepDocEmailSent(interviewId: string): Promise<void>;
  updateInterview(
    id: string,
    updates: Partial<Interview>,
  ): Promise<Interview | null>;
  createInterview(interview: InsertInterview): Promise<Interview>;
  getApplicationsPendingPrepReview(): Promise<Application[]>;

  // Job operations
  getJobs(): Promise<Job[]>;
  getJobsByClient(clientId: string): Promise<Job[]>;
  getQueueJobs(clientId: string, applierId: string): Promise<Job[]>;
  getJobByFeedId(feedJobId: number): Promise<Job | null>;
  createJob(job: Partial<Job>): Promise<Job>;
  deleteJob(id: string): Promise<void>;

  // Applier operations
  getAppliers(): Promise<Applier[]>;
  getApplier(id: string): Promise<Applier | null>;
  createApplier(applier: InsertApplier): Promise<Applier>;
  updateApplier(id: string, updates: UpdateApplier): Promise<Applier | null>;

  // Client document operations
  getClientDocuments(clientId: string): Promise<ClientDocument[]>;
  createClientDocument(document: InsertClientDocument): Promise<ClientDocument>;
  deleteClientDocument(clientId: string, documentType: string): Promise<void>;

  // Job criteria sample operations
  getJobSamples(clientId: string): Promise<JobCriteriaSample[]>;
  getJobSampleById(id: string): Promise<JobCriteriaSample | null>;
  createJobSample(sample: InsertJobCriteriaSample): Promise<JobCriteriaSample>;
  updateJobSample(
    id: string,
    updates: UpdateJobCriteriaSample,
  ): Promise<JobCriteriaSample | null>;
  deleteJobSample(id: string): Promise<void>;

  // Client job response operations
  getJobResponses(clientId: string): Promise<ClientJobResponse[]>;
  createJobResponse(
    response: InsertClientJobResponse,
  ): Promise<ClientJobResponse>;

  // Applier job session operations (job details come from JOIN with jobs table)
  getApplierSessions(applierId: string): Promise<ApplierJobSession[]>;
  getApplierSession(id: string): Promise<ApplierJobSession | null>;
  getApplierSessionByJob(
    jobId: string,
    applierId: string,
  ): Promise<ApplierJobSession | null>;
  createApplierSession(
    session: InsertApplierJobSession,
  ): Promise<ApplierJobSession>;
  updateApplierSession(
    id: string,
    updates: UpdateApplierJobSession,
  ): Promise<ApplierJobSession | null>;

  // Flagged application operations
  getFlaggedApplications(): Promise<FlaggedApplication[]>;
  getFlaggedApplicationsByStatus(
    status: "open" | "resolved",
  ): Promise<FlaggedApplication[]>;
  createFlaggedApplication(
    flagged: InsertFlaggedApplication,
  ): Promise<FlaggedApplication>;
  updateFlaggedApplication(
    id: string,
    updates: UpdateFlaggedApplication,
  ): Promise<FlaggedApplication | null>;

  // Applier earnings operations
  getApplierEarnings(applierId: string): Promise<ApplierEarning[]>;
  getApplierEarningsByDateRange(
    applierId: string,
    startDate: string,
    endDate: string,
  ): Promise<ApplierEarning[]>;
  createApplierEarning(earning: InsertApplierEarning): Promise<ApplierEarning>;
  /** Earnings that came from Wise sync (actual sent payments). Use for payout history. */
  getApplierWisePayouts(applierId: string): Promise<ApplierEarning[]>;
  findEarningByWiseTransferId(wiseTransferId: string): Promise<ApplierEarning | null>;
  updateApplierEarning(
    id: string,
    updates: UpdateApplierEarning,
  ): Promise<ApplierEarning | null>;
  getEarningsByClient(clientId: string): Promise<ApplierEarning[]>;
  getAllEarnings(): Promise<ApplierEarning[]>;

  // Notification operations
  getApplierNotifications(
    applierId: string,
    unreadOnly?: boolean,
  ): Promise<ApplierNotification[]>;
  createNotification(
    applierId: string,
    type: NotificationType,
    message: string,
  ): Promise<ApplierNotification>;
  markNotificationRead(id: string): Promise<void>;
  getRecentNotification(
    applierId: string,
    type: NotificationType,
    withinMinutes: number,
  ): Promise<ApplierNotification | null>;

  // Trainee operations
  getTrainees(): Promise<Trainee[]>;
  getTrainee(id: string): Promise<Trainee | null>;
  createTrainee(trainee: InsertTrainee & { id: string }): Promise<Trainee>;
  updateTrainee(id: string, updates: UpdateTrainee): Promise<Trainee | null>;

  // Training progress operations
  getTrainingProgress(traineeId: string): Promise<TrainingProgressRecord[]>;
  recordModuleCompletion(
    traineeId: string,
    moduleNumber: number,
  ): Promise<TrainingProgressRecord>;

  // Test submission operations
  getTestSubmissions(
    page: number,
    limit: number,
    search?: string,
  ): Promise<{ data: TestSubmission[]; total: number }>;
  getTestSubmission(id: string): Promise<TestSubmission | null>;
  markTestSubmissionInvited(id: string): Promise<boolean>;
}

/**
 * Paginate any Supabase query to work around the default 1000-row limit.
 * Fetches in pages of `pageSize` until all rows are retrieved.
 */
async function paginatedFetch<T>(
  buildQuery: (from: number, to: number) => any,
  pageSize = 1000,
): Promise<T[]> {
  const allData: T[] = [];
  let from = 0;
  while (true) {
    const { data, error } = await buildQuery(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    allData.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return allData;
}

export class SupabaseStorage implements IStorage {
  // Client operations
  async getClients(): Promise<Client[]> {
    return paginatedFetch<Client>((from, to) =>
      supabase.from("clients").select("*").range(from, to),
    );
  }

  async getClient(id: string): Promise<Client | null> {
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null; // Not found
      throw error;
    }
    return data;
  }

  async createClient(client: InsertClient): Promise<Client> {
    const { data, error } = await supabase
      .from("clients")
      .insert(client)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateClient(
    id: string,
    updates: UpdateClient,
  ): Promise<Client | null> {
    // Clean up empty strings to null for fields with unique constraints
    // Using Record type to allow null values for Supabase
    const cleanedUpdates: Record<string, unknown> = { ...updates };
    if (cleanedUpdates.client_gmail === "") {
      cleanedUpdates.client_gmail = null;
    }
    if (cleanedUpdates.email === "") {
      cleanedUpdates.email = null;
    }
    if (cleanedUpdates.contact_email === "") {
      cleanedUpdates.contact_email = null;
    }
    // Convert empty arrays to null for optional array fields
    if (
      Array.isArray(cleanedUpdates.target_job_titles) &&
      (cleanedUpdates.target_job_titles as string[]).length === 0
    ) {
      cleanedUpdates.target_job_titles = null;
    }
    if (
      Array.isArray(cleanedUpdates.required_skills) &&
      (cleanedUpdates.required_skills as string[]).length === 0
    ) {
      cleanedUpdates.required_skills = null;
    }
    if (
      Array.isArray(cleanedUpdates.nice_to_have_skills) &&
      (cleanedUpdates.nice_to_have_skills as string[]).length === 0
    ) {
      cleanedUpdates.nice_to_have_skills = null;
    }
    if (
      Array.isArray(cleanedUpdates.exclude_keywords) &&
      (cleanedUpdates.exclude_keywords as string[]).length === 0
    ) {
      cleanedUpdates.exclude_keywords = null;
    }
    if (
      Array.isArray(cleanedUpdates.seniority_levels) &&
      (cleanedUpdates.seniority_levels as string[]).length === 0
    ) {
      cleanedUpdates.seniority_levels = null;
    }

    const { data, error } = await supabase
      .from("clients")
      .update(cleanedUpdates)
      .eq("id", id)
      .select();

    if (error) {
      console.error("Error updating client:", error);
      throw error;
    }
    if (!data || data.length === 0) return null;
    return data[0];
  }

  async getClientCaptainLogStats(
    clientId: string,
    weekStartIso: string,
    weekEndIso: string,
  ): Promise<{
    applicationsThisWeek: number;
    totalApplications: number;
    interviews: number;
    rejections: number;
  }> {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [
      { count: totalApplications },
      { count: applicationsThisWeek },
      { count: interviews },
      { count: rejections },
    ] = await Promise.all([
      supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("client_id", clientId),
      supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("client_id", clientId)
        .gte("applied_at", sevenDaysAgo),
      supabase
        .from("interviews")
        .select("*", { count: "exact", head: true })
        .eq("client_id", clientId),
      supabase
        .from("applications")
        .select("*", { count: "exact", head: true })
        .eq("client_id", clientId)
        .ilike("status", "%reject%"),
    ]);

    return {
      applicationsThisWeek: applicationsThisWeek ?? 0,
      totalApplications: totalApplications ?? 0,
      interviews: interviews ?? 0,
      rejections: rejections ?? 0,
    };
  }

  // Application operations
  async getApplications(): Promise<Application[]> {
    return paginatedFetch<Application>((from, to) =>
      supabase
        .from("applications")
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, to),
    );
  }

  async getApplicationsSummary(opts?: { applierId?: string; since?: string }): Promise<
    Pick<
      Application,
      | "id"
      | "client_id"
      | "applier_id"
      | "applied_at"
      | "applied_date"
      | "created_at"
      | "status"
      | "status_updated_at"
      | "qa_status"
      | "duration_seconds"
    >[]
  > {
    return paginatedFetch((from, to) => {
      let q = supabase
        .from("applications")
        .select(
          "id, client_id, applier_id, applied_at, applied_date, created_at, status, status_updated_at, qa_status, duration_seconds",
        );
      if (opts?.applierId) q = q.eq("applier_id", opts.applierId);
      if (opts?.since) q = q.gte("created_at", opts.since);
      return q.order("created_at", { ascending: false }).range(from, to);
    });
  }

  async getApplicationsByClient(
    clientId: string,
    opts?: { page?: number; limit?: number; search?: string; applierId?: string },
  ): Promise<{ data: Application[]; total: number; interviews: number; offers: number }> {
    const page = opts?.page ?? 1;
    const limit = opts?.limit ?? 50;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from("applications")
      .select(
        `
        *,
        applier:appliers!applier_id (
          id,
          first_name,
          last_name,
          email
        )
      `,
        { count: "exact" },
      )
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });

    if (opts?.applierId) {
      query = query.eq("applier_id", opts.applierId);
    }
    if (opts?.search) {
      const words = opts.search.trim().split(/\s+/).filter(Boolean);
      if (words.length === 1) {
        query = query.or(`company_name.ilike.%${words[0]}%,job_title.ilike.%${words[0]}%`);
      } else if (words.length > 1) {
        const andParts = words
          .map((w) => `or(company_name.ilike.%${w}%,job_title.ilike.%${w}%)`)
          .join(",");
        query = query.or(`and(${andParts})`);
      }
    }

    // Supabase caps single requests at 1000 rows regardless of .range().
    // For large limits (e.g. interviews page requesting limit=5000),
    // paginate in 1000-row chunks.
    const pageSize = 1000;
    let allData: any[] = [];
    let totalCount: number | null = null;

    if (limit <= pageSize) {
      query = query.range(from, to);
      const { data, error, count } = await query;
      if (error) throw error;
      allData = data ?? [];
      totalCount = count;
    } else {
      let offset = from;
      const end = from + limit;
      while (offset < end) {
        const chunkEnd = Math.min(offset + pageSize - 1, end - 1);
        // Clone the query builder for each page by rebuilding it
        let pageQuery = supabase
          .from("applications")
          .select(
            `
            *,
            applier:appliers!applier_id (
              id,
              first_name,
              last_name,
              email
            )
          `,
            { count: "exact" },
          )
          .eq("client_id", clientId)
          .order("created_at", { ascending: false });
        if (opts?.applierId) pageQuery = pageQuery.eq("applier_id", opts.applierId);
        if (opts?.search) {
          const words = opts.search.trim().split(/\s+/).filter(Boolean);
          if (words.length === 1) {
            pageQuery = pageQuery.or(`company_name.ilike.%${words[0]}%,job_title.ilike.%${words[0]}%`);
          } else if (words.length > 1) {
            const andParts = words
              .map((w) => `or(company_name.ilike.%${w}%,job_title.ilike.%${w}%)`)
              .join(",");
            pageQuery = pageQuery.or(`and(${andParts})`);
          }
        }
        pageQuery = pageQuery.range(offset, chunkEnd);
        const { data, error, count } = await pageQuery;
        if (error) throw error;
        if (totalCount === null) totalCount = count;
        if (!data || data.length === 0) break;
        allData.push(...data);
        if (data.length < pageSize) break;
        offset += pageSize;
      }
    }

    const [interviewResult, offerResult] = await Promise.all([
      supabase.from("applications").select("id", { count: "exact", head: true }).eq("client_id", clientId).ilike("status", "interview"),
      supabase.from("applications").select("id", { count: "exact", head: true }).eq("client_id", clientId).ilike("status", "offer"),
    ]);

    return {
      data: allData as Application[],
      total: totalCount ?? 0,
      interviews: interviewResult.count ?? 0,
      offers: offerResult.count ?? 0,
    };
  }

  async getApplicationsAdminPaginated(opts: {
    page: number;
    limit: number;
    applierId?: string;
    search?: string;
  }): Promise<{
    data: Application[];
    total: number;
    scope_total: number;
    interviews: number;
    offers: number;
    applied: number;
  }> {
    const page = Math.max(1, opts.page);
    const limit = Math.min(100, Math.max(1, opts.limit));
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const searchTrimmed = opts.search?.trim().slice(0, 120);

    let query = supabase
      .from("applications")
      .select(
        `
        *,
        applier:appliers!applier_id (
          id,
          first_name,
          last_name,
          email
        ),
        client:clients!client_id (
          id,
          first_name,
          last_name
        )
      `,
        { count: "exact" },
      )
      .order("created_at", { ascending: false });

    if (opts.applierId) {
      query = query.eq("applier_id", opts.applierId);
    }
    if (searchTrimmed) {
      const words = searchTrimmed.split(/\s+/).filter(Boolean);
      if (words.length === 1) {
        query = query.or(
          `company_name.ilike.%${words[0]}%,job_title.ilike.%${words[0]}%`,
        );
      } else if (words.length > 1) {
        const andParts = words
          .map((w) => `or(company_name.ilike.%${w}%,job_title.ilike.%${w}%)`)
          .join(",");
        query = query.or(`and(${andParts})`);
      }
    }

    query = query.range(from, to);

    const scopeCountQuery = (() => {
      let q = supabase
        .from("applications")
        .select("id", { count: "exact", head: true });
      if (opts.applierId) {
        q = q.eq("applier_id", opts.applierId);
      }
      return q;
    })();

    const countWithApplierFilter = () => {
      let q = supabase
        .from("applications")
        .select("id", { count: "exact", head: true });
      if (opts.applierId) {
        q = q.eq("applier_id", opts.applierId);
      }
      return q;
    };

    const [
      { data, error, count },
      scopeCountResult,
      interviewResult,
      offerResult,
      appliedResult,
    ] = await Promise.all([
      query,
      scopeCountQuery,
      countWithApplierFilter().ilike("status", "interview"),
      countWithApplierFilter().ilike("status", "offer"),
      countWithApplierFilter().ilike("status", "applied"),
    ]);

    if (error) throw error;

    return {
      data: (data ?? []) as Application[],
      total: count ?? 0,
      scope_total: scopeCountResult.count ?? 0,
      interviews: interviewResult.count ?? 0,
      offers: offerResult.count ?? 0,
      applied: appliedResult.count ?? 0,
    };
  }

  async getApplicationsByApplier(applierId: string): Promise<Application[]> {
    const { data, error } = await supabase
      .from("applications")
      .select(
        `
        *,
        applier:appliers!applier_id (
          id,
          first_name,
          last_name,
          email
        )
      `,
      )
      .eq("applier_id", applierId);

    if (error) throw error;
    return data || [];
  }
  async getApplication(id: string): Promise<Application | null> {
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async createApplication(
    application: InsertApplication,
  ): Promise<Application> {
    const { data, error } = await supabase
      .from("applications")
      .insert(application)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateApplication(
    id: string,
    updates: Partial<Application>,
  ): Promise<Application | null> {
    const { data, error } = await supabase
      .from("applications")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Interview operations
  async getInterviews(): Promise<Interview[]> {
    return paginatedFetch<Interview>((from, to) =>
      supabase.from("interviews").select("*").range(from, to),
    );
  }

  async getInterviewsByClient(clientId: string): Promise<Interview[]> {
    return paginatedFetch<Interview>((from, to) =>
      supabase.from("interviews").select("*").eq("client_id", clientId).range(from, to),
    );
  }

  async getInterviewsCreatedSince(since: string): Promise<Interview[]> {
    return paginatedFetch<Interview>((from, to) =>
      supabase
        .from("interviews")
        .select("*")
        .gte("created_at", since)
        .is("digest_sent_at", null)
        .order("created_at", { ascending: true })
        .range(from, to),
    );
  }

  async markInterviewsDigestSent(interviewIds: string[]): Promise<void> {
    if (interviewIds.length === 0) return;
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("interviews")
      .update({ digest_sent_at: now })
      .in("id", interviewIds);
    if (error) throw error;
  }

  async getInterviewByApplicationId(
    applicationId: string,
  ): Promise<Interview | null> {
    const { data, error } = await supabase
      .from("interviews")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data ?? null;
  }

  async markInterviewPrepDocEmailSent(interviewId: string): Promise<void> {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("interviews")
      .update({ prep_doc_email_sent_at: now })
      .eq("id", interviewId);
    if (error) throw error;
  }

  async updateInterview(
    id: string,
    updates: Partial<Interview>,
  ): Promise<Interview | null> {
    const { data, error } = await supabase
      .from("interviews")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async getApplicationsPendingPrepReview(): Promise<Application[]> {
    return paginatedFetch<Application>((from, to) =>
      supabase
        .from("applications")
        .select("*")
        .not("prep_doc", "is", null)
        .not("prep_doc_generated_at", "is", null)
        .is("prep_doc_reviewed_at", null)
        .ilike("status", "interview")
        .order("prep_doc_generated_at", { ascending: false })
        .range(from, to),
    );
  }

  async createInterview(interview: InsertInterview): Promise<Interview> {
    const { data, error } = await supabase
      .from("interviews")
      .insert(interview)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Job operations
  async getJobs(): Promise<Job[]> {
    return paginatedFetch<Job>((from, to) =>
      supabase.from("jobs").select("*").range(from, to),
    );
  }

  async getJobsByClient(clientId: string): Promise<Job[]> {
    return paginatedFetch<Job>((from, to) =>
      supabase.from("jobs").select("*").eq("client_id", clientId).eq("status", "active").range(from, to),
    );
  }

  async getQueueJobs(clientId: string, applierId: string): Promise<Job[]> {
    // Get all jobs for the client
    const { data: jobs, error: jobsError } = await supabase
      .from("jobs")
      .select("*")
      .eq("client_id", clientId)
      .eq("status", "active");

    if (jobsError) throw jobsError;
    if (!jobs || jobs.length === 0) return [];

    // Get all applications by this applier
    const { data: applications, error: appsError } = await supabase
      .from("applications")
      .select("job_id")
      .eq("applier_id", applierId);

    if (appsError) throw appsError;

    // Get all flagged sessions by this applier
    const { data: flaggedSessions, error: flaggedError } = await supabase
      .from("applier_job_sessions")
      .select("job_id")
      .eq("applier_id", applierId)
      .eq("status", "flagged");

    if (flaggedError) throw flaggedError;

    // Get job IDs that have been applied to or flagged
    const appliedJobIds = new Set((applications || []).map((a) => a.job_id));
    const flaggedJobIds = new Set((flaggedSessions || []).map((s) => s.job_id));

    // Filter out jobs that have already been applied to or flagged
    return jobs.filter(
      (job) => !appliedJobIds.has(job.id) && !flaggedJobIds.has(job.id),
    );
  }

  async getJobByFeedId(feedJobId: number): Promise<Job | null> {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .eq("feed_job_id", feedJobId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async createJob(job: Partial<Job>): Promise<Job> {
    const { data, error } = await supabase
      .from("jobs")
      .insert(job)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteJob(id: string): Promise<void> {
    // First delete related applier_job_sessions
    await supabase.from("applier_job_sessions").delete().eq("job_id", id);

    // Then delete the job
    const { error } = await supabase.from("jobs").delete().eq("id", id);

    if (error) throw error;
  }

  async deleteTrainee(id: string): Promise<void> {
    const { error } = await supabase.from("trainees").delete().eq("id", id);
    if (error) throw error;
  }

  async deleteApplier(id: string): Promise<void> {
    const { error } = await supabase.from("appliers").delete().eq("id", id);
    if (error) throw error;
  }

  // Applier operations
  async getAppliers(): Promise<Applier[]> {
    return paginatedFetch<Applier>((from, to) =>
      supabase.from("appliers").select("*").range(from, to),
    );
  }

  async getApplier(id: string): Promise<Applier | null> {
    const { data, error } = await supabase
      .from("appliers")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async createApplier(applier: InsertApplier): Promise<Applier> {
    const { data, error } = await supabase
      .from("appliers")
      .insert(applier)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateApplier(
    id: string,
    updates: UpdateApplier,
  ): Promise<Applier | null> {
    const { data, error } = await supabase
      .from("appliers")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  // Client document operations
  async getClientDocuments(clientId: string): Promise<ClientDocument[]> {
    const { data, error } = await supabase
      .from("client_documents")
      .select("*")
      .eq("client_id", clientId);

    if (error) throw error;
    return data || [];
  }

  async createClientDocument(
    document: InsertClientDocument,
  ): Promise<ClientDocument> {
    // Upsert - update if same client_id + document_type exists, otherwise insert
    const { data, error } = await supabase
      .from("client_documents")
      .upsert(document, {
        onConflict: "client_id,document_type",
        ignoreDuplicates: false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteClientDocument(
    clientId: string,
    documentType: string,
  ): Promise<void> {
    const { error } = await supabase
      .from("client_documents")
      .delete()
      .eq("client_id", clientId)
      .eq("document_type", documentType);

    if (error) throw error;
  }

  // Job criteria sample operations
  async getJobSamples(clientId: string): Promise<JobCriteriaSample[]> {
    const { data, error } = await supabase
      .from("job_criteria_samples")
      .select("*")
      .eq("client_id", clientId)
      .eq("status", "active")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async getJobSampleById(id: string): Promise<JobCriteriaSample | null> {
    const { data, error } = await supabase
      .from("job_criteria_samples")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async createJobSample(
    sample: InsertJobCriteriaSample,
  ): Promise<JobCriteriaSample> {
    const { data, error } = await supabase
      .from("job_criteria_samples")
      .insert(sample)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateJobSample(
    id: string,
    updates: UpdateJobCriteriaSample,
  ): Promise<JobCriteriaSample | null> {
    const { data, error } = await supabase
      .from("job_criteria_samples")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async deleteJobSample(id: string): Promise<void> {
    const { error } = await supabase
      .from("job_criteria_samples")
      .delete()
      .eq("id", id);

    if (error) throw error;
  }

  // Client job response operations
  async getJobResponses(clientId: string): Promise<ClientJobResponse[]> {
    const { data, error } = await supabase
      .from("client_job_responses")
      .select("*")
      .eq("client_id", clientId);

    if (error) throw error;
    return data || [];
  }

  async createJobResponse(
    response: InsertClientJobResponse,
  ): Promise<ClientJobResponse> {
    const sampleData = {
      ...response,
      responded_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("client_job_responses")
      .insert(sampleData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Applier job session operations
  // Note: Uses Supabase's relational query to join with jobs table
  async getApplierSessions(applierId: string): Promise<ApplierJobSession[]> {
    const { data, error } = await supabase
      .from("applier_job_sessions")
      .select(
        `
        *,
        job:jobs(job_title, company_name, job_url, client_id)
      `,
      )
      .eq("applier_id", applierId)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async getApplierSession(id: string): Promise<ApplierJobSession | null> {
    const { data, error } = await supabase
      .from("applier_job_sessions")
      .select(
        `
        *,
        job:jobs(job_title, company_name, job_url, client_id)
      `,
      )
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async getApplierSessionByJob(
    jobId: string,
    applierId: string,
  ): Promise<ApplierJobSession | null> {
    const { data, error } = await supabase
      .from("applier_job_sessions")
      .select(
        `
        *,
        job:jobs(job_title, company_name, job_url, client_id)
      `,
      )
      .eq("job_id", jobId)
      .eq("applier_id", applierId)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async createApplierSession(
    session: InsertApplierJobSession,
  ): Promise<ApplierJobSession> {
    const { data, error } = await supabase
      .from("applier_job_sessions")
      .insert(session)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateApplierSession(
    id: string,
    updates: UpdateApplierJobSession,
  ): Promise<ApplierJobSession | null> {
    const { data, error } = await supabase
      .from("applier_job_sessions")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  // Flagged application operations
  async getFlaggedApplications(): Promise<FlaggedApplication[]> {
    return paginatedFetch<FlaggedApplication>((from, to) =>
      supabase
        .from("flagged_applications")
        .select(
          `
          *,
          session:applier_job_sessions(
            *,
            job:jobs(*),
            applier:appliers(*)
          )
        `,
        )
        .order("created_at", { ascending: false })
        .range(from, to),
    );
  }

  async getFlaggedApplicationsByStatus(
    status: "open" | "resolved",
  ): Promise<FlaggedApplication[]> {
    return paginatedFetch<FlaggedApplication>((from, to) =>
      supabase
        .from("flagged_applications")
        .select(
          `
          *,
          session:applier_job_sessions(
            *,
            job:jobs(*),
            applier:appliers(*)
          )
        `,
        )
        .eq("status", status)
        .order("created_at", { ascending: false })
        .range(from, to),
    );
  }

  async createFlaggedApplication(
    flagged: InsertFlaggedApplication,
  ): Promise<FlaggedApplication> {
    const { data, error } = await supabase
      .from("flagged_applications")
      .insert(flagged)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateFlaggedApplication(
    id: string,
    updates: UpdateFlaggedApplication,
  ): Promise<FlaggedApplication | null> {
    const { data, error } = await supabase
      .from("flagged_applications")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  // Applier earnings operations
  async getApplierEarnings(applierId: string): Promise<ApplierEarning[]> {
    return paginatedFetch<ApplierEarning>((from, to) =>
      supabase
        .from("applier_earnings")
        .select("*")
        .eq("applier_id", applierId)
        .order("earned_date", { ascending: false })
        .range(from, to),
    );
  }

  async getApplierEarningsByDateRange(
    applierId: string,
    startDate: string,
    endDate: string,
  ): Promise<ApplierEarning[]> {
    const { data, error } = await supabase
      .from("applier_earnings")
      .select("*")
      .eq("applier_id", applierId)
      .gte("earned_date", startDate)
      .lte("earned_date", endDate)
      .order("earned_date", { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async createApplierEarning(
    earning: InsertApplierEarning,
  ): Promise<ApplierEarning> {
    const earningData = {
      ...earning,
      earned_date:
        earning.earned_date || new Date().toISOString().split("T")[0],
    };

    const { data, error } = await supabase
      .from("applier_earnings")
      .insert(earningData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getApplierWisePayouts(applierId: string): Promise<ApplierEarning[]> {
    const { data, error } = await supabase
      .from("applier_earnings")
      .select("*")
      .eq("applier_id", applierId)
      .not("wise_transfer_id", "is", null)
      .order("earned_date", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  async findEarningByWiseTransferId(wiseTransferId: string): Promise<ApplierEarning | null> {
    const { data, error } = await supabase
      .from("applier_earnings")
      .select("*")
      .eq("wise_transfer_id", String(wiseTransferId))
      .maybeSingle();
    if (error) throw error;
    return data as ApplierEarning | null;
  }

  async updateApplierEarning(
    id: string,
    updates: UpdateApplierEarning,
  ): Promise<ApplierEarning | null> {
    const { data, error } = await supabase
      .from("applier_earnings")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async getEarningsByClient(clientId: string): Promise<ApplierEarning[]> {
    return paginatedFetch<ApplierEarning>((from, to) =>
      supabase
        .from("applier_earnings")
        .select("*")
        .eq("client_id", clientId)
        .order("earned_date", { ascending: false })
        .range(from, to),
    );
  }

  async getAllEarnings(): Promise<ApplierEarning[]> {
    return paginatedFetch<ApplierEarning>((from, to) =>
      supabase
        .from("applier_earnings")
        .select("*")
        .order("earned_date", { ascending: false })
        .range(from, to),
    );
  }

  // Notification operations
  async getApplierNotifications(
    applierId: string,
    unreadOnly?: boolean,
  ): Promise<ApplierNotification[]> {
    let query = supabase
      .from("applier_notifications")
      .select("*")
      .eq("applier_id", applierId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (unreadOnly) {
      query = query.eq("is_read", false);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async createNotification(
    applierId: string,
    type: NotificationType,
    message: string,
  ): Promise<ApplierNotification> {
    const { data, error } = await supabase
      .from("applier_notifications")
      .insert({
        applier_id: applierId,
        type,
        message,
        is_read: false,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async markNotificationRead(id: string): Promise<void> {
    const { error } = await supabase
      .from("applier_notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) throw error;
  }

  async getRecentNotification(
    applierId: string,
    type: NotificationType,
    withinMinutes: number,
  ): Promise<ApplierNotification | null> {
    const cutoff = new Date(
      Date.now() - withinMinutes * 60 * 1000,
    ).toISOString();

    const { data, error } = await supabase
      .from("applier_notifications")
      .select("*")
      .eq("applier_id", applierId)
      .eq("type", type)
      .gte("created_at", cutoff)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) throw error;
    return data?.[0] || null;
  }

  // Trainee operations
  async getTrainees(): Promise<Trainee[]> {
    return paginatedFetch<Trainee>((from, to) =>
      supabase
        .from("trainees")
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, to),
    );
  }

  async getTrainee(id: string): Promise<Trainee | null> {
    const { data, error } = await supabase
      .from("trainees")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  async createTrainee(
    trainee: InsertTrainee & { id: string },
  ): Promise<Trainee> {
    const { data, error } = await supabase
      .from("trainees")
      .insert({ ...trainee, status: "training" })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateTrainee(
    id: string,
    updates: UpdateTrainee,
  ): Promise<Trainee | null> {
    const { data, error } = await supabase
      .from("trainees")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  }

  // Training progress operations
  async getTrainingProgress(
    traineeId: string,
  ): Promise<TrainingProgressRecord[]> {
    const { data, error } = await supabase
      .from("training_progress")
      .select("*")
      .eq("trainee_id", traineeId)
      .order("module_number", { ascending: true });

    if (error) throw error;
    return data || [];
  }

  async recordModuleCompletion(
    traineeId: string,
    moduleNumber: number,
  ): Promise<TrainingProgressRecord> {
    const { data, error } = await supabase
      .from("training_progress")
      .upsert(
        { trainee_id: traineeId, module_number: moduleNumber },
        { onConflict: "trainee_id,module_number" },
      )
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Test submission operations
  async getTestSubmissions(
    page: number,
    limit: number,
    search?: string,
  ): Promise<{ data: TestSubmission[]; total: number }> {
    const offset = (page - 1) * limit;

    // Fetch all passed submissions (optionally filtered), then de-duplicate
    // by candidate_email in memory so each candidate only appears once in the
    // admin "Test Passers" view.
    let dataQuery = supabase
      .from("test_submissions")
      .select("*")
      .eq("passed", true);
    if (search) {
      dataQuery = dataQuery.or(
        `candidate_name.ilike.%${search}%,candidate_email.ilike.%${search}%`,
      );
    }

    const { data, error } = await dataQuery.order("created_at", {
      ascending: false,
    });
    if (error) throw error;

    const submissions = (data as TestSubmission[]) || [];

    // De-duplicate by submission address (candidate_email), keeping the most
    // recent submission for each email address.
    const seenEmails = new Set<string>();
    const deduped: TestSubmission[] = [];
    for (const submission of submissions) {
      const emailKey = submission.candidate_email
        ? submission.candidate_email.toLowerCase()
        : "";
      if (!emailKey) {
        // If for some reason there's no email, keep the row as-is.
        deduped.push(submission);
        continue;
      }
      if (seenEmails.has(emailKey)) continue;
      seenEmails.add(emailKey);
      deduped.push(submission);
    }

    // Sort by score highest to lowest for the Test Passers tab
    deduped.sort(
      (a, b) => (b.overall_score ?? 0) - (a.overall_score ?? 0),
    );

    const total = deduped.length;
    const paginated = deduped.slice(offset, offset + limit);

    return { data: paginated, total };
  }

  async getTestSubmission(id: string): Promise<TestSubmission | null> {
    const { data, error } = await supabase
      .from("test_submissions")
      .select("*")
      .eq("id", id)
      .single();
    if (error) return null;
    return data as TestSubmission;
  }

  async markTestSubmissionInvited(id: string): Promise<boolean> {
    const { error } = await supabase
      .from("test_submissions")
      .update({ invited_at: new Date().toISOString() })
      .eq("id", id)
      .is("invited_at", null);
    return !error;
  }
}

export const storage = new SupabaseStorage();
