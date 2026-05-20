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
  ClientJobResponse,
  InsertClientJobResponse,
  ApplierJobSession,
  FlaggedApplication,
  DisplayJob,
  FeedFlaggedJob,
  Trainee,
  InsertTrainee,
  TrainingProgressRecord,
  TestSubmission,
} from "@shared/schema";
import { supabase } from "./supabase";
import { isUiPreviewMode } from "./previewMode";

const API_BASE = "/api";

export async function apiFetch(
  url: string,
  options?: RequestInit,
): Promise<Response> {
  const headers: HeadersInit = {
    ...(options?.headers || {}),
  };

  const preview = await isUiPreviewMode();
  if (!preview && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }
  }

  return fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });
}

// Applier Stats type
export interface ApplierStats {
  dailyApps: number;
  dailyGoal: number;
  timeWorked: string;
  avgTimePerApp: string;
  projectedFinish: string;
  weeklyApps: number;
  weeklyEarnings: number;
  dailyEarnings: number;
  estimatedBasePay: number;
  interviewRate: number;
  jobsWaiting: number;
  totalApps: number;
}

// Fetch applier dashboard stats
export async function fetchApplierStats(
  applierId: string,
): Promise<ApplierStats> {
  const res = await apiFetch(`${API_BASE}/applier-stats/${applierId}`);
  if (!res.ok) throw new Error("Failed to fetch applier stats");
  return res.json();
}

// Leaderboard
import type { LeaderboardResponse, ApplierNotification } from "@shared/schema";

export async function fetchLeaderboard(
  applierId?: string,
  scope?: string,
): Promise<LeaderboardResponse> {
  const qs = new URLSearchParams();
  if (applierId) qs.set("applier_id", applierId);
  if (scope) qs.set("scope", scope);
  const params = qs.toString() ? `?${qs}` : "";
  const res = await apiFetch(`${API_BASE}/leaderboard${params}`);
  if (!res.ok) throw new Error("Failed to fetch leaderboard");
  return res.json();
}

export async function fetchMyRank(applierId: string): Promise<{
  rank: number | null;
  totalAppliers: number;
}> {
  const res = await apiFetch(
    `${API_BASE}/my-leaderboard-rank?applier_id=${applierId}`,
  );
  if (!res.ok) throw new Error("Failed to fetch rank");
  return res.json();
}

// Notifications
export async function fetchMyNotifications(
  unreadOnly = true,
  applierId?: string,
): Promise<ApplierNotification[]> {
  const params = new URLSearchParams();
  if (unreadOnly) params.set("unread", "true");
  if (applierId) params.set("applier_id", applierId);
  const res = await apiFetch(`${API_BASE}/my-notifications?${params}`);
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return res.json();
}

export async function dismissNotification(id: string): Promise<void> {
  await apiFetch(`${API_BASE}/notifications/${id}/read`, { method: "POST" });
}

// Document upload - get presigned URL
export async function requestUploadUrl(file: {
  name: string;
  size: number;
  type: string;
}) {
  const res = await apiFetch(`${API_BASE}/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: file.name,
      size: file.size,
      contentType: file.type,
    }),
  });
  if (!res.ok) throw new Error("Failed to get upload URL");
  return res.json() as Promise<{ uploadURL: string; objectPath: string }>;
}

// Upload file to presigned URL
export async function uploadToPresignedUrl(file: File, uploadURL: string) {
  const res = await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
  if (!res.ok) throw new Error("Failed to upload file");
}

// Client documents API
export async function fetchClientDocuments(
  clientId: string,
): Promise<ClientDocument[]> {
  const res = await apiFetch(`${API_BASE}/clients/${clientId}/documents`);
  if (!res.ok) throw new Error("Failed to fetch client documents");
  return res.json();
}

export async function saveClientDocument(
  clientId: string,
  document: Omit<InsertClientDocument, "client_id">,
): Promise<ClientDocument> {
  const res = await apiFetch(`${API_BASE}/clients/${clientId}/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(document),
  });
  if (!res.ok) throw new Error("Failed to save client document");
  return res.json();
}

export async function deleteClientDocument(
  clientId: string,
  documentType: string,
): Promise<void> {
  const res = await apiFetch(
    `${API_BASE}/clients/${clientId}/documents/${documentType}`,
    {
      method: "DELETE",
    },
  );
  if (!res.ok) throw new Error("Failed to delete client document");
}

// Client API
export async function fetchClients(): Promise<Client[]> {
  const res = await apiFetch(`${API_BASE}/clients`);
  if (!res.ok) throw new Error("Failed to fetch clients");
  return res.json();
}

export async function fetchClient(id: string): Promise<Client> {
  const res = await apiFetch(`${API_BASE}/clients/${id}`);
  if (!res.ok) throw new Error("Failed to fetch client");
  return res.json();
}

export async function createClient(client: InsertClient): Promise<Client> {
  const res = await apiFetch(`${API_BASE}/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(client),
  });
  if (!res.ok) throw new Error("Failed to create client");
  return res.json();
}

export async function updateClient(
  id: string,
  updates: UpdateClient,
): Promise<Client> {
  const res = await apiFetch(`${API_BASE}/clients/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update client");
  return res.json();
}

// Applier API
export async function fetchAppliers(): Promise<Applier[]> {
  const res = await apiFetch(`${API_BASE}/appliers`);
  if (!res.ok) throw new Error("Failed to fetch appliers");
  return res.json();
}

export async function fetchApplier(id: string): Promise<Applier> {
  const res = await apiFetch(`${API_BASE}/appliers/${id}`);
  if (!res.ok) throw new Error("Failed to fetch applier");
  return res.json();
}

export async function createApplier(applier: InsertApplier): Promise<Applier> {
  const res = await apiFetch(`${API_BASE}/appliers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(applier),
  });
  if (!res.ok) throw new Error("Failed to create applier");
  return res.json();
}

export async function updateApplier(
  id: string,
  updates: UpdateApplier,
): Promise<Applier> {
  const res = await apiFetch(`${API_BASE}/appliers/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = (body as { error?: string })?.error || "Failed to update applier";
    throw new Error(message);
  }
  return res.json();
}

export async function deleteApplier(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/appliers/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete applier");
}

// Application API
export interface PaginatedApplications {
  data: Application[];
  total: number;
  /** Admin: total rows in scope (applier filter) ignoring search — for stats */
  scope_total?: number;
  interviews: number;
  offers: number;
  /** Present on admin list responses */
  applied?: number;
  page: number;
  limit: number;
}

export async function fetchApplications(params: {
  client_id: string;
  page?: number;
  limit?: number;
  search?: string;
  applier_id?: string;
}): Promise<PaginatedApplications>;
/** Admin: paginated all applications (no client_id) */
export async function fetchApplications(params: {
  page?: number;
  limit?: number;
  applier_id?: string;
  search?: string;
}): Promise<PaginatedApplications>;
export async function fetchApplications(params?: {
  client_id?: string;
  applier_id?: string;
  page?: number;
  limit?: number;
  search?: string;
}): Promise<PaginatedApplications> {
  const queryParams = new URLSearchParams();
  if (params?.client_id) queryParams.set("client_id", params.client_id);
  if (params?.applier_id) queryParams.set("applier_id", params.applier_id);
  if (params?.page) queryParams.set("page", String(params.page));
  if (params?.limit) queryParams.set("limit", String(params.limit));
  if (params?.search) queryParams.set("search", params.search);

  const url = queryParams.toString()
    ? `${API_BASE}/applications?${queryParams}`
    : `${API_BASE}/applications`;

  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Failed to fetch applications");
  return res.json();
}

export async function createApplication(
  application: InsertApplication,
): Promise<Application> {
  const res = await apiFetch(`${API_BASE}/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(application),
  });
  if (!res.ok) throw new Error("Failed to create application");
  return res.json();
}

export async function updateApplication(
  id: string,
  updates: Partial<Application>,
): Promise<Application> {
  const res = await apiFetch(`${API_BASE}/applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update application");
  return res.json();
}

// Interview API
export async function fetchInterviews(params?: {
  client_id?: string;
}): Promise<Interview[]> {
  const queryParams = new URLSearchParams();
  if (params?.client_id) queryParams.set("client_id", params.client_id);

  const url = queryParams.toString()
    ? `${API_BASE}/interviews?${queryParams}`
    : `${API_BASE}/interviews`;

  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Failed to fetch interviews");
  return res.json();
}

export async function createInterview(
  interview: InsertInterview,
): Promise<Interview> {
  const res = await apiFetch(`${API_BASE}/interviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(interview),
  });
  if (!res.ok) throw new Error("Failed to create interview");
  return res.json();
}

// Job API
export async function fetchJobs(params?: {
  client_id?: string;
}): Promise<Job[]> {
  const queryParams = new URLSearchParams();
  if (params?.client_id) queryParams.set("client_id", params.client_id);

  const url = queryParams.toString()
    ? `${API_BASE}/jobs?${queryParams}`
    : `${API_BASE}/jobs`;

  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Failed to fetch jobs");
  return res.json();
}

// Queue Jobs API - now uses Feed API
export async function fetchQueueJobs(applierId: string): Promise<DisplayJob[]> {
  const queryParams = new URLSearchParams();
  queryParams.set("applier_id", applierId);

  const res = await apiFetch(`${API_BASE}/queue-jobs?${queryParams}`);
  if (!res.ok) throw new Error("Failed to fetch queue jobs");
  return res.json();
}

// Job Sample API
export async function fetchJobSamples(
  clientId: string,
): Promise<JobCriteriaSample[]> {
  const res = await apiFetch(`${API_BASE}/clients/${clientId}/job-samples`);
  if (!res.ok) throw new Error("Failed to fetch job samples");
  return res.json();
}

export async function createJobSamplesBulk(
  clientId: string,
  urls: string[],
): Promise<JobCriteriaSample[]> {
  const res = await apiFetch(
    `${API_BASE}/clients/${clientId}/job-samples/bulk`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls }),
    },
  );
  if (!res.ok) throw new Error("Failed to create job samples");
  return res.json();
}

export async function updateJobSample(
  id: string,
  updates: Partial<JobCriteriaSample>,
): Promise<JobCriteriaSample> {
  const res = await apiFetch(`${API_BASE}/job-samples/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error("Failed to update job sample");
  return res.json();
}

export async function deleteJobSample(id: string): Promise<void> {
  const res = await apiFetch(`${API_BASE}/job-samples/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete job sample");
}

export async function scrapeJobSample(id: string): Promise<JobCriteriaSample> {
  const res = await apiFetch(`${API_BASE}/job-samples/${id}/scrape`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to scrape job sample");
  return res.json();
}

// Client Job Response API
export async function fetchJobResponses(
  clientId: string,
): Promise<ClientJobResponse[]> {
  const res = await apiFetch(`${API_BASE}/clients/${clientId}/job-responses`);
  if (!res.ok) throw new Error("Failed to fetch job responses");
  return res.json();
}

export async function createJobResponse(
  clientId: string,
  response: Omit<InsertClientJobResponse, "client_id">,
): Promise<ClientJobResponse> {
  const res = await apiFetch(`${API_BASE}/clients/${clientId}/job-responses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(response),
  });
  if (!res.ok) throw new Error("Failed to create job response");
  return res.json();
}

// Applier Session API
// @deprecated - Use applyToJob and flagJob instead
export async function fetchApplierSessions(
  applierId: string,
): Promise<ApplierJobSession[]> {
  const res = await apiFetch(
    `${API_BASE}/applier-sessions?applier_id=${applierId}`,
  );
  if (!res.ok) throw new Error("Failed to fetch applier sessions");
  return res.json();
}

// @deprecated - Timer now tracked locally, no need to start session
export async function startReviewSession(data: {
  job_id: string;
  applier_id: string;
}): Promise<ApplierJobSession> {
  const res = await apiFetch(`${API_BASE}/applier-sessions/start-review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to start review session");
  return res.json();
}

// @deprecated - Use applyToJob instead
export async function markSessionApplied(
  sessionId: string,
): Promise<{ session: ApplierJobSession; application: Application }> {
  const res = await apiFetch(
    `${API_BASE}/applier-sessions/${sessionId}/applied`,
    {
      method: "POST",
    },
  );
  if (!res.ok) throw new Error("Failed to mark as applied");
  return res.json();
}

// @deprecated - Use flagJob instead
export async function flagSession(
  sessionId: string,
  comment: string,
): Promise<{
  session: ApplierJobSession;
  flaggedApplication: FlaggedApplication;
}> {
  const res = await apiFetch(`${API_BASE}/applier-sessions/${sessionId}/flag`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment }),
  });
  if (!res.ok) throw new Error("Failed to flag job");
  return res.json();
}

// ========================================
// Feed API Functions (New)
// ========================================

// Apply to job via Feed API
export async function applyToJob(data: {
  applier_id: string;
  job_id: number;
  duration_seconds: number;
  job_title: string;
  company_name: string;
  job_url: string;
  client_id: string;
}): Promise<{ success: boolean; application: Application }> {
  const res = await apiFetch(`${API_BASE}/apply-job`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to apply to job");
  return res.json();
}

// Flag job via Feed API
export async function flagJob(data: {
  applier_id: string;
  job_id: number;
  comment: string;
}): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/flag-job`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to flag job");
  return res.json();
}

// Get flagged jobs via Feed API (Admin)
export async function fetchFeedFlaggedJobs(): Promise<FeedFlaggedJob[]> {
  const res = await apiFetch(`${API_BASE}/feed-flagged-jobs`);
  if (!res.ok) throw new Error("Failed to fetch flagged jobs");
  return res.json();
}

// Resolve flagged job via Feed API
export async function resolveFlag(data: {
  applier_id: string;
  job_id: number;
  note?: string;
}): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/resolve-flag`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to resolve flag");
  return res.json();
}

// Flagged Applications API (Admin) - @deprecated Use fetchFeedFlaggedJobs instead
export async function fetchFlaggedApplications(
  status?: "open" | "resolved",
): Promise<FlaggedApplication[]> {
  const url = status
    ? `${API_BASE}/flagged-applications?status=${status}`
    : `${API_BASE}/flagged-applications`;
  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Failed to fetch flagged applications");
  return res.json();
}

export async function resolveFlaggedApplication(
  id: string,
  data: { resolved_by: string; resolution_note?: string },
): Promise<FlaggedApplication> {
  const res = await apiFetch(`${API_BASE}/flagged-applications/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "resolved", ...data }),
  });
  if (!res.ok) throw new Error("Failed to resolve flagged application");
  return res.json();
}

// Admin Client Costs API
export interface ClientCost {
  client_id: string;
  client_name: string;
  total_cost: number;
  paid_amount: number;
  pending_amount: number;
  earnings_breakdown: {
    application_milestone: number;
    interview_bonus: number;
    placement_bonus: number;
  };
}

export async function fetchClientCosts(): Promise<ClientCost[]> {
  const res = await apiFetch(`${API_BASE}/admin/client-costs`);
  if (!res.ok) throw new Error("Failed to fetch client costs");
  return res.json();
}

// Admin Overview API
export interface ApplierPerformance {
  id: string;
  name: string;
  email: string;
  status: "Active" | "Idle" | "Inactive" | "Offline";
  lastActive: string;
  dailyApps: number;
  dailyGoal: number;
  weeklyApps: number;
  weeklyGoal: number;
  qaScore: number;
  interviewRate: number;
  totalApps: number;
}

export interface AdminOverview {
  summary: {
    totalDailyApps: number;
    totalWeeklyApps: number;
    activeReviewers: number;
    totalAppliers: number;
    avgQaScore: number;
  };
  appliers: ApplierPerformance[];
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const res = await apiFetch(`${API_BASE}/admin/overview`);
  if (!res.ok) throw new Error("Failed to fetch admin overview");
  return res.json();
}

// Admin Client Performance API
export interface ClientPerformance {
  id: string;
  name: string;
  status: string;
  startDate: string;
  lastActivity: string;
  totalApps: number;
  interviews: number;
  offers: number;
  spend: number;
}

export async function fetchClientPerformance(): Promise<ClientPerformance[]> {
  const res = await apiFetch(`${API_BASE}/admin/client-performance`);
  if (!res.ok) throw new Error("Failed to fetch client performance");
  return res.json();
}
// Job Filter API
export interface JobFilterResult {
  decision: "HARD_SKIP" | "CONTINUE";
  match_strength: "strong" | "moderate" | "weak" | "none";
  company: string;
  job_title: string;
  reason: string;
  skip_category: string;
}

export async function filterJobDescription(
  clientId: string,
  jobDescription: string,
): Promise<JobFilterResult> {
  const res = await apiFetch(`${API_BASE}/job-filter`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      job_description: jobDescription,
    }),
  });
  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ error: "Failed to filter job" }));
    throw new Error(error.error || "Failed to filter job");
  }
  return res.json();
}

// ClientGPT Answer API
export async function askClientGPTAnswer(
  clientId: string,
  jobDescription: string,
  question: string,
): Promise<{ answer: string }> {
  const res = await apiFetch(`${API_BASE}/client-gpt-answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      job_description: jobDescription,
      question,
    }),
  });
  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ error: "Failed to generate answer" }));
    throw new Error(error.error || "Failed to generate answer");
  }
  return res.json();
}

// ClientGPT Multi-Answer API
export async function askClientGPTAnswers(
  clientId: string,
  jobDescription: string,
  questions: string[],
): Promise<{ answers: string[] }> {
  const res = await apiFetch(`${API_BASE}/client-gpt-answers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      job_description: jobDescription,
      questions,
    }),
  });
  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ error: "Failed to generate answers" }));
    throw new Error(error.error || "Failed to generate answers");
  }
  return res.json();
}

// Resume Tailor API
export interface ResumeTailorResponse {
  suggestions: string;
  client_name: string;
}
export async function deleteClient(id: string): Promise<void> {
  const response = await apiFetch(`${API_BASE}/clients/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete client");
  }
}

export async function getResumeSuggestions(
  clientId: string,
  jobDescription: string,
): Promise<ResumeTailorResponse> {
  const res = await apiFetch(`${API_BASE}/resume-tailor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      job_description: jobDescription,
    }),
  });
  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ error: "Failed to get suggestions" }));
    throw new Error(error.error || "Failed to get suggestions");
  }
  return res.json();
}

// ========================================
// Trainee API
// ========================================

export async function fetchTrainees(): Promise<Trainee[]> {
  const res = await apiFetch(`${API_BASE}/trainees`);
  if (!res.ok) throw new Error("Failed to fetch trainees");
  return res.json();
}

export async function fetchTrainee(
  id: string,
): Promise<Trainee & { progress: TrainingProgressRecord[] }> {
  const res = await apiFetch(`${API_BASE}/trainees/${id}`);
  if (!res.ok) throw new Error("Failed to fetch trainee");
  return res.json();
}

export async function createTrainee(
  trainee: InsertTrainee,
): Promise<{ trainee: Trainee; generatedPassword: string }> {
  const res = await apiFetch(`${API_BASE}/trainees`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(trainee),
  });
  if (!res.ok) throw new Error("Failed to create trainee");
  return res.json();
}

export async function confirmTrainee(id: string): Promise<Trainee> {
  const res = await apiFetch(`${API_BASE}/trainees/${id}/confirm`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to confirm trainee");
  return res.json();
}

export interface TrialDayStat {
  day: number;
  date: string;
  count: number;
}

export async function fetchTraineeTrialStats(
  id: string,
): Promise<{ days: TrialDayStat[] }> {
  const res = await apiFetch(`${API_BASE}/trainees/${id}/trial-stats`);
  if (!res.ok) throw new Error("Failed to fetch trial stats");
  return res.json();
}

export async function rejectTrainee(id: string): Promise<Trainee> {
  const res = await apiFetch(`${API_BASE}/trainees/${id}/reject`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to reject trainee");
  return res.json();
}

export async function removeTrainee(id: string): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/trainees/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to remove trainee");
  return res.json();
}

// ========================================
// Test Submissions API
// ========================================

export async function fetchTestSubmissions(
  page: number = 1,
  limit: number = 50,
  search?: string,
): Promise<{ data: TestSubmission[]; total: number }> {
  let url = `${API_BASE}/admin/test-submissions?page=${page}&limit=${limit}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  const res = await apiFetch(url);
  if (!res.ok) throw new Error("Failed to fetch test submissions");
  return res.json();
}

export async function fetchAllTestSubmissions(): Promise<TestSubmission[]> {
  const res = await apiFetch(
    `${API_BASE}/admin/test-submissions?page=1&limit=10000`,
  );
  if (!res.ok) throw new Error("Failed to fetch test submissions");
  const result = await res.json();
  return result.data;
}

export async function sendOnboardEmail(
  email: string,
  password: string,
  firstName: string,
): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/admin/send-onboard-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, firstName }),
  });
  if (!res.ok) {
    const err = await res
      .json()
      .catch(() => ({ error: "Failed to send email" }));
    throw new Error(err.error || "Failed to send email");
  }
  return res.json();
}
// ========================================
// Test passer onboarding + trainee email
// ========================================

export async function onboardTestPasser(
  submissionId: string,
  assignedClientId?: string,
): Promise<{ trainee: Trainee; generatedPassword: string }> {
  const res = await apiFetch(`${API_BASE}/admin/onboard-test-passer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      submissionId,
      assignedClientId: assignedClientId || undefined,
    }),
  });
  if (!res.ok) throw new Error("Failed to onboard test passer");
  return res.json();
}

export async function sendTraineeEmail(
  traineeId: string,
  subject: string,
  body: string,
): Promise<{ success: boolean }> {
  const res = await apiFetch(`${API_BASE}/trainees/${traineeId}/send-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subject, body }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.error || "Failed to send trainee email");
  }
  return res.json();
}
