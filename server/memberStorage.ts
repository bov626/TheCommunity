import type { Application, Client, ClientDocument } from "@shared/schema";
import { supabase } from "./supabase";

export type MemberRow = Client & { id: string; email: string };

function rowToMember(row: Record<string, unknown>): MemberRow {
  return row as MemberRow;
}

function rowToApplication(row: Record<string, unknown>): Application {
  const r = row as Record<string, unknown>;
  return {
    ...r,
    applier_id: r.member_id as string,
    client_id: r.member_id as string,
  } as Application;
}

export function formatLeaderboardName(
  firstName: string,
  lastName: string,
): string {
  const initial = lastName?.trim()?.charAt(0)?.toUpperCase() ?? "";
  return initial ? `${firstName.trim()} ${initial}.` : firstName.trim();
}

export const memberStorage = {
  async getMemberByEmail(email: string): Promise<MemberRow | null> {
    const { data, error } = await supabase
      .from("members")
      .select("*")
      .eq("email", email.toLowerCase())
      .maybeSingle();
    if (error) throw error;
    return data ? rowToMember(data) : null;
  },

  async getMember(id: string): Promise<MemberRow | null> {
    const { data, error } = await supabase
      .from("members")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToMember(data) : null;
  },

  async getMembers(): Promise<MemberRow[]> {
    const { data, error } = await supabase.from("members").select("*");
    if (error) throw error;
    return (data ?? []).map(rowToMember);
  },

  async updateMember(
    id: string,
    updates: Partial<MemberRow>,
  ): Promise<MemberRow | null> {
    const { data, error } = await supabase
      .from("members")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? rowToMember(data) : null;
  },

  async getMemberDocuments(memberId: string): Promise<ClientDocument[]> {
    const { data, error } = await supabase
      .from("member_documents")
      .select("*")
      .eq("member_id", memberId);
    if (error) throw error;
    return (data ?? []).map((d) => ({
      id: d.id,
      client_id: d.member_id,
      document_type: d.document_type,
      file_url: d.file_url,
      file_name: d.file_name,
      object_path: d.file_url,
      created_at: d.created_at,
    })) as ClientDocument[];
  },

  async getApplicationsSummary(opts?: { memberId?: string; since?: string }) {
    let q = supabase
      .from("applications")
      .select(
        "id, member_id, applied_at, applied_date, created_at, status, status_updated_at, qa_status, duration_seconds",
      );
    if (opts?.memberId) q = q.eq("member_id", opts.memberId);
    if (opts?.since) q = q.gte("applied_at", opts.since);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      applier_id: row.member_id,
      client_id: row.member_id,
      applied_at: row.applied_at,
      applied_date: row.applied_date,
      created_at: row.created_at,
      status: row.status,
      status_updated_at: row.status_updated_at,
      qa_status: row.qa_status,
      duration_seconds: row.duration_seconds,
    }));
  },

  async getApplicationsByMember(
    memberId: string,
    opts?: { page?: number; limit?: number; search?: string },
  ): Promise<{
    data: Application[];
    total: number;
    interviews: number;
    offers: number;
  }> {
    const page = opts?.page ?? 1;
    const limit = opts?.limit ?? 50;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let q = supabase
      .from("applications")
      .select("*", { count: "exact" })
      .eq("member_id", memberId)
      .order("applied_at", { ascending: false });

    if (opts?.search?.trim()) {
      const term = `%${opts.search.trim()}%`;
      q = q.or(`company_name.ilike.${term},job_title.ilike.${term}`);
    }

    const { data, error, count } = await q.range(from, to);
    if (error) throw error;

    const apps = (data ?? []).map(rowToApplication);

    const interviews = apps.filter(
      (a) => a.status?.toLowerCase() === "interview",
    ).length;
    const offers = apps.filter((a) =>
      ["offer", "offered"].includes(a.status?.toLowerCase() ?? ""),
    ).length;

    return {
      data: apps,
      total: count ?? apps.length,
      interviews,
      offers,
    };
  },

  async getApplication(id: string): Promise<Application | null> {
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToApplication(data) : null;
  },

  async createApplication(
    input: Partial<Application> & {
      member_id: string;
      job_title: string;
      company_name: string;
      job_url: string;
    },
  ): Promise<Application> {
    const row = {
      member_id: input.member_id,
      status: input.status ?? "applied",
      feed_job_id: input.feed_job_id ?? -1,
      feed_source: input.feed_source ?? "manual",
      job_title: input.job_title,
      company_name: input.company_name,
      job_url: input.job_url,
      linkedin_url: input.linkedin_url ?? input.job_url,
      source: input.source ?? "Manual",
      applied_at: input.applied_at ?? new Date().toISOString(),
      applied_date:
        input.applied_date ?? new Date().toISOString().split("T")[0],
      duration_seconds: input.duration_seconds ?? 0,
      job_description: input.job_description ?? null,
      client_gpt_answers: input.client_gpt_answers ?? null,
    };
    const { data, error } = await supabase
      .from("applications")
      .insert(row)
      .select()
      .single();
    if (error) throw error;
    return rowToApplication(data);
  },

  async updateApplication(
    id: string,
    updates: Partial<Application> & {
      prep_doc?: string | null;
      prep_doc_generated_at?: string | null;
      prep_doc_reviewed_at?: string | null;
    },
  ): Promise<Application | null> {
    const { data, error } = await supabase
      .from("applications")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data ? rowToApplication(data) : null;
  },

  async createInterview(input: {
    application_id: string;
    member_id: string;
    company_name: string;
    job_title: string;
    interview_datetime?: string;
    interview_type?: string;
    prep_doc_status?: string;
  }) {
    const { data, error } = await supabase
      .from("interviews")
      .insert({
        application_id: input.application_id,
        member_id: input.member_id,
        company_name: input.company_name,
        job_title: input.job_title,
        interview_datetime:
          input.interview_datetime ?? new Date().toISOString(),
        interview_type: input.interview_type ?? "Phone",
        prep_doc_status: input.prep_doc_status ?? "pending",
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async getInterviewByApplicationId(applicationId: string) {
    const { data, error } = await supabase
      .from("interviews")
      .select("*")
      .eq("application_id", applicationId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
};
