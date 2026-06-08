import { supabase } from "@/lib/supabase";
import {
  MEMBER_DOCUMENTS_BUCKET,
  buildMemberDocumentObjectPath,
  isLegacyReplitObjectPath,
  isMemberDocumentStoragePath,
  type MemberDocumentStorageType,
} from "@shared/memberDocumentStorage";
import {
  inferMemberDocumentContentType,
  validateMemberDocumentFile,
} from "@/lib/memberDocumentFile";
import { isUiPreviewMode } from "@/lib/previewMode";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/** Upload a resume or cover letter to Supabase Storage (preview uses data URLs). */
export async function uploadMemberDocumentFile(
  memberId: string,
  documentType: MemberDocumentStorageType,
  file: File,
): Promise<string> {
  validateMemberDocumentFile(file);
  const preview = await isUiPreviewMode();
  if (preview) {
    return readFileAsDataUrl(file);
  }

  const objectPath = buildMemberDocumentObjectPath(
    memberId,
    documentType,
    file.name,
  );
  const { error } = await supabase.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .upload(objectPath, file, {
      upsert: true,
      contentType: inferMemberDocumentContentType(file),
    });
  if (error) {
    throw new Error(error.message);
  }
  return objectPath;
}

/** Turn a stored path (or data URL) into a URL the browser can fetch. */
export async function resolveMemberDocumentAccessUrl(
  storedPathOrUrl: string | null | undefined,
): Promise<string | null> {
  if (!storedPathOrUrl) return null;
  if (
    storedPathOrUrl.startsWith("data:") ||
    storedPathOrUrl.startsWith("http")
  ) {
    return storedPathOrUrl;
  }
  if (isLegacyReplitObjectPath(storedPathOrUrl)) {
    return null;
  }
  if (!isMemberDocumentStoragePath(storedPathOrUrl)) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .createSignedUrl(storedPathOrUrl, 3600);
  if (error || !data?.signedUrl) {
    return null;
  }
  return data.signedUrl;
}

export function isLegacyMemberDocumentPath(
  path: string | null | undefined,
): boolean {
  return !!path && isLegacyReplitObjectPath(path);
}
