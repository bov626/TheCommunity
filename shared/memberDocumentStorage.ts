/** Supabase Storage paths for member resume / cover letter files */

export const MEMBER_DOCUMENTS_BUCKET = "member-documents";

export type MemberDocumentStorageType = "resume" | "cover-letter";

const EXT_PATTERN = /\.(pdf|docx?)$/i;

export function buildMemberDocumentObjectPath(
  memberId: string,
  documentType: MemberDocumentStorageType,
  fileName: string,
): string {
  const match = fileName.match(EXT_PATTERN);
  if (!match) {
    throw new Error("File must be PDF, DOC, or DOCX.");
  }
  const ext = match[0].toLowerCase();
  return `${memberId}/${documentType}${ext}`;
}

/** Legacy Replit object storage paths (no longer served). */
export function isLegacyReplitObjectPath(path: string): boolean {
  return path.startsWith("/objects/") || path.startsWith("objects/");
}

/** Path stored in DB pointing at Supabase Storage (not data URL or HTTP). */
export function isMemberDocumentStoragePath(path: string): boolean {
  if (!path || path.startsWith("data:") || path.startsWith("http")) {
    return false;
  }
  return !isLegacyReplitObjectPath(path);
}
