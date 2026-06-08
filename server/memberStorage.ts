import type { Application, Client, ClientDocument } from "@shared/schema";
import { applicationIdentityMatches } from "@shared/applicationIdentity";
import { supabase } from "./supabase";
import {
  isLikelyInterviewPrepFileName,
} from "@shared/memberDocumentValidation";
import { dedupeHooliApplications } from "./tourHooliApplication";

export type MemberOnboardingState = {
  questionnaire_completed: boolean;
  call_booked: boolean;
  tour_completed: boolean;
};

export type MemberRow = Client & {
  id: string;
  email: string;
  questionnaire_completed?: boolean;
  call_booked?: boolean;
  tour_completed?: boolean;
};

export function onboardingFromMember(row: MemberRow): MemberOnboardingState {
  return {
    questionnaire_completed: Boolean(row.questionnaire_completed),
    call_booked: Boolean(row.call_booked),
    tour_completed: Boolean(row.tour_completed),
  };
}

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
  const first = firstName?.trim() ?? "";
  const last = lastName?.trim() ?? "";
  if (!first) return last || "Member";
  if (!last || last === "—") return first;
  return `${first} ${last}`;
}

export function splitDisplayName(name: string): {
  first_name: string;
  last_name: string;
} {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { first_name: "Member", last_name: "—" };
  }
  if (parts.length === 1) {
    return { first_name: parts[0], last_name: "—" };
  }
  return {
    first_name: parts[0],
    last_name: parts.slice(1).join(" "),
  };
}

export type OnboardingFormPayload = {
  name: string;
  linkedIn?: string | null;
  resumePath?: string | null;
  coverLetterPath?: string | null;
  answers?: Record<string, unknown>;
  totalPoints?: number;
  tier?: string | null;
};

export function buildOnboardingTranscript(payload: OnboardingFormPayload): string {
  return JSON.stringify({
    answers: payload.answers ?? {},
    totalPoints: payload.totalPoints ?? 0,
    tier: payload.tier ?? null,
    linkedIn: payload.linkedIn ?? null,
    resumePath: payload.resumePath ?? null,
    coverLetterPath: payload.coverLetterPath ?? null,
    submittedAt: new Date().toISOString(),
  });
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

  async createMember(input: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
  }): Promise<MemberRow> {
    const { data, error } = await supabase
      .from("members")
      .insert({
        id: input.id,
        email: input.email.toLowerCase(),
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        status: "onboarding",
        daily_application_target: 10,
        questionnaire_completed: false,
        call_booked: false,
        tour_completed: false,
      })
      .select()
      .single();
    if (error) throw error;
    return rowToMember(data);
  },

  async updateMemberOnboarding(
    id: string,
    patch: Partial<MemberOnboardingState> & {
      onboarding_transcript?: string | null;
      status?: string;
    },
  ): Promise<MemberRow | null> {
    return memberStorage.updateMember(id, patch as Partial<MemberRow>);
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

  async upsertMemberDocument(
    memberId: string,
    input: {
      document_type: string;
      file_url: string;
      file_name: string;
      content_type?: string;
    },
  ): Promise<ClientDocument> {
    const { data, error } = await supabase
      .from("member_documents")
      .upsert(
        {
          member_id: memberId,
          document_type: input.document_type,
          file_url: input.file_url,
          file_name: input.file_name,
        },
        { onConflict: "member_id,document_type" },
      )
      .select()
      .single();
    if (error) throw error;
    return {
      id: data.id,
      client_id: data.member_id,
      document_type: data.document_type,
      file_url: data.file_url,
      file_name: data.file_name,
      object_path: data.file_url,
      content_type: input.content_type,
      created_at: data.created_at,
    } as ClientDocument;
  },

  async deleteMemberDocument(
    memberId: string,
    documentType: string,
  ): Promise<void> {
    const { error } = await supabase
      .from("member_documents")
      .delete()
      .eq("member_id", memberId)
      .eq("document_type", documentType);
    if (error) throw error;
  },

  /** Questionnaire submit: member profile, transcript, and document rows */
  async persistOnboardingSubmission(
    memberId: string,
    payload: OnboardingFormPayload,
  ): Promise<MemberRow | null> {
    const { first_name, last_name } = splitDisplayName(payload.name);
    const answers = (payload.answers ?? {}) as Record<string, string>;
    const linkedinUrl =
      payload.linkedIn?.trim() ||
      (typeof answers.linkedIn === "string" ? answers.linkedIn.trim() : "") ||
      null;

    const resumeName = answers.resumeFileName?.trim() || "resume.pdf";
    const coverName =
      answers.coverLetterFileName?.trim() || "cover-letter.pdf";
    const resumePath = payload.resumePath?.trim() || null;
    const coverPath = payload.coverLetterPath?.trim() || null;
    const validResumePath =
      resumePath && !isLikelyInterviewPrepFileName(resumeName)
        ? resumePath
        : null;
    const validCoverPath =
      coverPath && !isLikelyInterviewPrepFileName(coverName)
        ? coverPath
        : null;

    if (resumePath && !validResumePath) {
      console.warn(
        `[onboarding] Ignoring interview prep file saved as resume for ${memberId}`,
      );
    }
    if (coverPath && !validCoverPath) {
      console.warn(
        `[onboarding] Ignoring interview prep file saved as cover letter for ${memberId}`,
      );
    }

    const updated = await memberStorage.updateMember(memberId, {
      first_name,
      last_name,
      linkedin_url: linkedinUrl,
      resume_url: validResumePath,
      cover_letter_url: validCoverPath,
      questionnaire_completed: true,
      onboarding_transcript: buildOnboardingTranscript(payload),
    });

    if (!updated) return null;

    if (validResumePath) {
      await memberStorage.upsertMemberDocument(memberId, {
        document_type: "resume",
        file_url: validResumePath,
        file_name: resumeName,
      });
      const { syncResumeTextFromStorage } = await import("./memberDocumentText");
      void syncResumeTextFromStorage(
        memberId,
        validResumePath,
        resumeName,
      ).catch((err) => console.error("[resume-text] onboarding", err));
    }

    if (validCoverPath) {
      await memberStorage.upsertMemberDocument(memberId, {
        document_type: "cover-letter",
        file_url: validCoverPath,
        file_name: coverName,
      });
      const { syncCoverLetterTextFromStorage } = await import(
        "./memberDocumentText"
      );
      void syncCoverLetterTextFromStorage(
        memberId,
        validCoverPath,
        coverName,
      ).catch((err) => console.error("[cover-letter-text] onboarding", err));
    }

    return updated;
  },

  async getApplicationsSummary(opts?: { memberId?: string; since?: string }) {
    let q = supabase
      .from("applications")
      .select(
        "id, member_id, applied_at, applied_date, created_at, status, status_updated_at, qa_status, duration_seconds",
      );
    if (opts?.memberId) q = q.eq("member_id", opts.memberId);
    const { data, error } = await q;
    if (error) throw error;
    let rows = (data ?? []).map((row) => ({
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
    if (opts?.since) {
      const sinceMs = new Date(opts.since).getTime();
      rows = rows.filter((row) => {
        const d = new Date(
          row.applied_at || row.applied_date || row.created_at || 0,
        );
        return !Number.isNaN(d.getTime()) && d.getTime() >= sinceMs;
      });
    }
    return rows;
  },

  async getApplicationsByMember(
    memberId: string,
    opts?: { page?: number; limit?: number; search?: string; dedupeHooli?: boolean },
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

    const rawApps = (data ?? []).map(rowToApplication);
    const dedupeHooli = opts?.dedupeHooli !== false;
    const apps = dedupeHooli ? dedupeHooliApplications(rawApps) : rawApps;
    const removedDuplicates = dedupeHooli ? rawApps.length - apps.length : 0;

    const interviews = apps.filter(
      (a) => a.status?.toLowerCase() === "interview",
    ).length;
    const offers = apps.filter((a) =>
      ["offer", "offered"].includes(a.status?.toLowerCase() ?? ""),
    ).length;

    return {
      data: apps,
      total: Math.max(0, (count ?? apps.length) - removedDuplicates),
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

  async findApplicationByCompanyAndTitle(
    memberId: string,
    companyName: string,
    jobTitle: string,
  ): Promise<{
    id: string;
    job_title: string;
    company_name: string;
    applied_at: string | null;
    applied_date: string | null;
  } | null> {
    const { data, error } = await supabase
      .from("applications")
      .select("id, job_title, company_name, applied_at, applied_date")
      .eq("member_id", memberId);
    if (error) throw error;

    const target = { company_name: companyName, job_title: jobTitle };
    for (const row of data ?? []) {
      if (
        applicationIdentityMatches(target, {
          company_name: row.company_name,
          job_title: row.job_title,
        })
      ) {
        return {
          id: row.id,
          job_title: row.job_title,
          company_name: row.company_name,
          applied_at: row.applied_at,
          applied_date: row.applied_date,
        };
      }
    }
    return null;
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

  async deleteApplication(id: string): Promise<void> {
    const { error } = await supabase.from("applications").delete().eq("id", id);
    if (error) throw error;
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

  async updateInterview(
    id: string,
    updates: { prep_doc_status?: string },
  ) {
    const { data, error } = await supabase
      .from("interviews")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data;
  },
};
