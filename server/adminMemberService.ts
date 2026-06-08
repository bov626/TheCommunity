import {
  isLegacyReplitObjectPath,
  isMemberDocumentStoragePath,
} from "@shared/memberDocumentStorage";
import { parseOnboardingTranscript } from "@shared/onboardingForm";
import { supabase } from "./supabase";
import { memberStorage } from "./memberStorage";
import {
  createSignedMemberDocumentDownloadUrl,
  deleteMemberStorageObject,
} from "./memberDocumentStorage";

export class AdminMemberNotFoundError extends Error {
  constructor() {
    super("Member not found");
    this.name = "AdminMemberNotFoundError";
  }
}

export type AdminMemberProgress = {
  questionnaire_completed: boolean;
  has_logged_in: boolean;
  tour_completed: boolean;
  has_application: boolean;
};

export type AdminMemberSummary = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  status: string;
  created_at: string | null;
  progress: AdminMemberProgress;
};

export type AdminMemberDocumentAccess = {
  available: boolean;
  downloadUrl: string | null;
  fileName: string | null;
  legacyOnly?: boolean;
};

export type AdminMemberApplicationStats = {
  totalApplications: number;
  avgTimePerApp: string;
  interviewCount: number;
};

type ApplicationSummaryRow = {
  duration_seconds?: number | null;
  status?: string | null;
};

export function computeMemberApplicationStats(
  apps: ApplicationSummaryRow[],
): AdminMemberApplicationStats | null {
  if (apps.length === 0) return null;

  const totalDuration = apps.reduce(
    (sum, app) => sum + (app.duration_seconds || 0),
    0,
  );
  const avgSeconds = Math.round(totalDuration / apps.length);
  const avgMins = Math.floor(avgSeconds / 60);
  const avgSecs = avgSeconds % 60;
  const interviewCount = apps.filter(
    (app) => app.status?.toLowerCase() === "interview",
  ).length;

  return {
    totalApplications: apps.length,
    avgTimePerApp: `${avgMins}:${avgSecs.toString().padStart(2, "0")}`,
    interviewCount,
  };
}

export type AdminMemberDetail = AdminMemberSummary & {
  questionnaire_completed: boolean;
  linkedin_url: string | null;
  onboarding: ReturnType<typeof parseOnboardingTranscript>;
  application_stats: AdminMemberApplicationStats | null;
  documents: {
    resume: AdminMemberDocumentAccess;
    coverLetter: AdminMemberDocumentAccess;
    linkedIn: { available: boolean; url: string | null };
  };
};

async function getAuthLoginStatusByMemberIds(
  memberIds: string[],
): Promise<Map<string, boolean>> {
  const loginById = new Map<string, boolean>();
  if (!supabase || memberIds.length === 0) return loginById;

  await Promise.all(
    memberIds.map(async (id) => {
      try {
        const { data, error } = await supabase.auth.admin.getUserById(id);
        if (error || !data.user) {
          loginById.set(id, false);
          return;
        }
        loginById.set(id, Boolean(data.user.last_sign_in_at));
      } catch {
        loginById.set(id, false);
      }
    }),
  );

  return loginById;
}

async function getApplicationCountsByMemberIds(
  memberIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const id of memberIds) counts.set(id, 0);
  if (memberIds.length === 0) return counts;

  const apps = await memberStorage.getApplicationsSummary();
  for (const app of apps) {
    const memberId = app.client_id;
    if (!memberIds.includes(memberId)) continue;
    counts.set(memberId, (counts.get(memberId) ?? 0) + 1);
  }
  return counts;
}

export async function buildAdminMemberSummaries(): Promise<AdminMemberSummary[]> {
  const members = await memberStorage.getMembers();
  members.sort(
    (a, b) =>
      new Date(b.created_at ?? 0).getTime() -
      new Date(a.created_at ?? 0).getTime(),
  );

  const memberIds = members.map((m) => m.id);
  const [loginById, appCounts] = await Promise.all([
    getAuthLoginStatusByMemberIds(memberIds),
    getApplicationCountsByMemberIds(memberIds),
  ]);

  return members.map((member) => ({
    id: member.id,
    email: member.email,
    first_name: member.first_name,
    last_name: member.last_name,
    status: member.status,
    created_at: member.created_at ?? null,
    progress: {
      questionnaire_completed: Boolean(member.questionnaire_completed),
      has_logged_in: loginById.get(member.id) ?? false,
      tour_completed: Boolean(member.tour_completed),
      has_application: (appCounts.get(member.id) ?? 0) > 0,
    },
  }));
}

async function resolveMemberDocumentAccess(
  storedPath: string | null | undefined,
  fileName: string | null,
): Promise<AdminMemberDocumentAccess> {
  if (!storedPath) {
    return { available: false, downloadUrl: null, fileName: null };
  }
  if (storedPath.startsWith("http") || storedPath.startsWith("data:")) {
    return {
      available: true,
      downloadUrl: storedPath,
      fileName,
    };
  }
  if (isLegacyReplitObjectPath(storedPath)) {
    return {
      available: false,
      downloadUrl: null,
      fileName,
      legacyOnly: true,
    };
  }
  if (isMemberDocumentStoragePath(storedPath)) {
    const downloadUrl = await createSignedMemberDocumentDownloadUrl(storedPath);
    return {
      available: true,
      downloadUrl,
      fileName,
    };
  }
  return { available: false, downloadUrl: null, fileName };
}

export async function buildAdminMemberDetail(
  memberId: string,
): Promise<AdminMemberDetail | null> {
  const member = await memberStorage.getMember(memberId);
  if (!member) return null;

  const [loginById, appCounts, docs, memberApps] = await Promise.all([
    getAuthLoginStatusByMemberIds([memberId]),
    getApplicationCountsByMemberIds([memberId]),
    memberStorage.getMemberDocuments(memberId),
    memberStorage.getApplicationsSummary({ memberId }),
  ]);

  const onboarding = parseOnboardingTranscript(member.onboarding_transcript);
  const resumeDoc = docs.find((d) => d.document_type === "resume");
  const coverDoc = docs.find((d) => d.document_type === "cover-letter");

  const resumePath =
    member.resume_url ?? onboarding?.resumePath ?? resumeDoc?.file_url ?? null;
  const coverPath =
    member.cover_letter_url ??
    onboarding?.coverLetterPath ??
    coverDoc?.file_url ??
    null;
  const linkedInUrl =
    member.linkedin_url ??
    onboarding?.linkedIn ??
    (typeof onboarding?.answers?.linkedIn === "string"
      ? onboarding.answers.linkedIn
      : null);

  const [resume, coverLetter] = await Promise.all([
    resolveMemberDocumentAccess(
      resumePath,
      resumeDoc?.file_name ??
        (typeof onboarding?.answers?.resumeFileName === "string"
          ? onboarding.answers.resumeFileName
          : null),
    ),
    resolveMemberDocumentAccess(
      coverPath,
      coverDoc?.file_name ??
        (typeof onboarding?.answers?.coverLetterFileName === "string"
          ? onboarding.answers.coverLetterFileName
          : null),
    ),
  ]);

  const normalizedLinkedIn =
    linkedInUrl?.trim() && linkedInUrl.trim() !== "N/A"
      ? linkedInUrl.trim()
      : null;

  return {
    id: member.id,
    email: member.email,
    first_name: member.first_name,
    last_name: member.last_name,
    status: member.status,
    created_at: member.created_at ?? null,
    questionnaire_completed: Boolean(member.questionnaire_completed),
    linkedin_url: normalizedLinkedIn,
    progress: {
      questionnaire_completed: Boolean(member.questionnaire_completed),
      has_logged_in: loginById.get(member.id) ?? false,
      tour_completed: Boolean(member.tour_completed),
      has_application: (appCounts.get(member.id) ?? 0) > 0,
    },
    onboarding,
    application_stats: computeMemberApplicationStats(memberApps),
    documents: {
      resume,
      coverLetter,
      linkedIn: {
        available: Boolean(normalizedLinkedIn),
        url: normalizedLinkedIn,
      },
    },
  };
}

export async function deleteAdminMember(memberId: string): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase not configured");
  }

  const member = await memberStorage.getMember(memberId);
  if (!member) {
    throw new AdminMemberNotFoundError();
  }

  const docs = await memberStorage.getMemberDocuments(memberId);
  const storagePaths = new Set<string>();
  for (const doc of docs) {
    if (doc.file_url) storagePaths.add(doc.file_url);
    if (doc.object_path) storagePaths.add(doc.object_path);
  }
  if (member.resume_url) storagePaths.add(member.resume_url);
  if (member.cover_letter_url) storagePaths.add(member.cover_letter_url);

  for (const objectPath of storagePaths) {
    try {
      await deleteMemberStorageObject(objectPath);
    } catch (error) {
      console.error(
        `[admin/members] failed to delete storage object ${objectPath}:`,
        error,
      );
    }
  }

  const { error: dbError } = await supabase
    .from("members")
    .delete()
    .eq("id", memberId);
  if (dbError) throw dbError;

  const { error: authError } = await supabase.auth.admin.deleteUser(memberId);
  if (authError) {
    console.error("[admin/members] auth delete failed:", authError.message);
  }
}
