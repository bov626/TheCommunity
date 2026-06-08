// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./supabase", () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      admin: {
        getUserById: vi.fn(),
        deleteUser: vi.fn(),
      },
    },
  },
}));

vi.mock("./memberDocumentStorage", () => ({
  deleteMemberStorageObject: vi.fn(),
  createSignedMemberDocumentDownloadUrl: vi.fn(),
}));

vi.mock("./memberStorage", () => ({
  memberStorage: {
    getMembers: vi.fn(),
    getApplicationsSummary: vi.fn(),
    getMember: vi.fn(),
    getMemberDocuments: vi.fn(),
  },
}));

import { supabase } from "./supabase";
import { memberStorage } from "./memberStorage";
import { deleteMemberStorageObject, createSignedMemberDocumentDownloadUrl } from "./memberDocumentStorage";
import {
  buildAdminMemberSummaries,
  buildAdminMemberDetail,
  computeMemberApplicationStats,
  deleteAdminMember,
  AdminMemberNotFoundError,
} from "./adminMemberService";

describe("buildAdminMemberSummaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("includes login, tour, and application progress for each member", async () => {
    vi.mocked(memberStorage.getMembers).mockResolvedValue([
      {
        id: "member-1",
        email: "alex@example.com",
        first_name: "Alex",
        last_name: "Rivera",
        status: "onboarding",
        created_at: "2026-06-01T00:00:00.000Z",
        tour_completed: true,
        questionnaire_completed: false,
      },
      {
        id: "member-2",
        email: "new@example.com",
        first_name: "New",
        last_name: "Member",
        status: "onboarding",
        created_at: "2026-06-02T00:00:00.000Z",
        tour_completed: false,
        questionnaire_completed: false,
      },
    ] as never);

    vi.mocked(memberStorage.getApplicationsSummary).mockResolvedValue([
      { client_id: "member-1" },
    ] as never);

    vi.mocked(supabase!.auth.admin.getUserById).mockImplementation(
      async (id: string) => {
        if (id === "member-1") {
          return {
            data: { user: { last_sign_in_at: "2026-06-03T00:00:00.000Z" } },
            error: null,
          } as never;
        }
        return { data: { user: { last_sign_in_at: null } }, error: null } as never;
      },
    );

    const summaries = await buildAdminMemberSummaries();
    const alex = summaries.find((m) => m.id === "member-1");
    const newbie = summaries.find((m) => m.id === "member-2");

    expect(summaries).toHaveLength(2);
    expect(alex?.progress).toEqual({
      questionnaire_completed: false,
      has_logged_in: true,
      tour_completed: true,
      has_application: true,
    });
    expect(newbie?.progress).toEqual({
      questionnaire_completed: false,
      has_logged_in: false,
      tour_completed: false,
      has_application: false,
    });
  });
});

describe("buildAdminMemberDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns onboarding answers and signed document URLs", async () => {
    vi.mocked(memberStorage.getMember).mockResolvedValue({
      id: "member-1",
      email: "alex@example.com",
      first_name: "Alex",
      last_name: "Rivera",
      status: "onboarding",
      created_at: "2026-06-01T00:00:00.000Z",
      tour_completed: true,
      questionnaire_completed: true,
      linkedin_url: "https://linkedin.com/in/alex",
      resume_url: "member-1/resume.pdf",
      cover_letter_url: "member-1/cover-letter.pdf",
      onboarding_transcript: JSON.stringify({
        answers: {
          bestJob: "Best role ever",
          targetRoles: "PM roles",
        },
        totalPoints: 1200,
        tier: "Main Character Energy",
        linkedIn: "https://linkedin.com/in/alex",
        resumePath: "member-1/resume.pdf",
        coverLetterPath: "member-1/cover-letter.pdf",
        submittedAt: "2026-06-02T00:00:00.000Z",
      }),
    } as never);

    vi.mocked(memberStorage.getMemberDocuments).mockResolvedValue([
      {
        document_type: "resume",
        file_url: "member-1/resume.pdf",
        file_name: "resume.pdf",
      },
      {
        document_type: "cover-letter",
        file_url: "member-1/cover-letter.pdf",
        file_name: "cover-letter.pdf",
      },
    ] as never);

    vi.mocked(memberStorage.getApplicationsSummary).mockResolvedValue([
      { client_id: "member-1", duration_seconds: 125, status: "applied" },
      { client_id: "member-1", duration_seconds: 55, status: "interview" },
    ] as never);

    vi.mocked(supabase!.auth.admin.getUserById).mockResolvedValue({
      data: { user: { last_sign_in_at: "2026-06-03T00:00:00.000Z" } },
      error: null,
    } as never);

    vi.mocked(createSignedMemberDocumentDownloadUrl).mockImplementation(
      async (path: string) => `https://signed.example/${path}`,
    );

    const detail = await buildAdminMemberDetail("member-1");

    expect(detail).not.toBeNull();
    expect(detail?.onboarding?.answers.bestJob).toBe("Best role ever");
    expect(detail?.documents.resume.downloadUrl).toBe(
      "https://signed.example/member-1/resume.pdf",
    );
    expect(detail?.documents.coverLetter.downloadUrl).toBe(
      "https://signed.example/member-1/cover-letter.pdf",
    );
    expect(detail?.documents.linkedIn.url).toBe("https://linkedin.com/in/alex");
    expect(detail?.questionnaire_completed).toBe(true);
    expect(detail?.application_stats).toEqual({
      totalApplications: 2,
      avgTimePerApp: "1:30",
      interviewCount: 1,
    });
  });

  it("returns null application stats when member has no applications", async () => {
    vi.mocked(memberStorage.getMember).mockResolvedValue({
      id: "member-2",
      email: "new@example.com",
      first_name: "New",
      last_name: "Member",
      status: "onboarding",
      created_at: "2026-06-01T00:00:00.000Z",
      tour_completed: false,
      questionnaire_completed: false,
      linkedin_url: null,
      resume_url: null,
      cover_letter_url: null,
      onboarding_transcript: null,
    } as never);

    vi.mocked(memberStorage.getMemberDocuments).mockResolvedValue([]);
    vi.mocked(memberStorage.getApplicationsSummary).mockResolvedValue([]);
    vi.mocked(supabase!.auth.admin.getUserById).mockResolvedValue({
      data: { user: { last_sign_in_at: null } },
      error: null,
    } as never);

    const detail = await buildAdminMemberDetail("member-2");

    expect(detail?.application_stats).toBeNull();
  });

  it("returns null for a missing member", async () => {
    vi.mocked(memberStorage.getMember).mockResolvedValue(null);
    await expect(buildAdminMemberDetail("missing")).resolves.toBeNull();
  });
});

describe("computeMemberApplicationStats", () => {
  it("returns null when there are no applications", () => {
    expect(computeMemberApplicationStats([])).toBeNull();
  });

  it("computes totals, average time, and interview count", () => {
    expect(
      computeMemberApplicationStats([
        { duration_seconds: 90, status: "applied" },
        { duration_seconds: 150, status: "interview" },
        { duration_seconds: 60, status: "rejected" },
      ]),
    ).toEqual({
      totalApplications: 3,
      avgTimePerApp: "1:40",
      interviewCount: 1,
    });
  });
});

describe("deleteAdminMember", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes member storage, database row, and auth user", async () => {
    vi.mocked(memberStorage.getMember).mockResolvedValue({
      id: "member-1",
      email: "alex@example.com",
      resume_url: "member-1/resume.pdf",
      cover_letter_url: null,
    } as never);
    vi.mocked(memberStorage.getMemberDocuments).mockResolvedValue([
      {
        file_url: "member-1/resume.pdf",
        object_path: "member-1/resume.pdf",
      },
    ] as never);
    vi.mocked(supabase!.from).mockReturnValue({
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    } as never);
    vi.mocked(supabase!.auth.admin.deleteUser).mockResolvedValue({
      error: null,
    } as never);

    await deleteAdminMember("member-1");

    expect(deleteMemberStorageObject).toHaveBeenCalledWith(
      "member-1/resume.pdf",
    );
    expect(supabase!.auth.admin.deleteUser).toHaveBeenCalledWith("member-1");
  });

  it("throws when deleting a missing member", async () => {
    vi.mocked(memberStorage.getMember).mockResolvedValue(null);
    await expect(deleteAdminMember("missing")).rejects.toBeInstanceOf(
      AdminMemberNotFoundError,
    );
  });
});
