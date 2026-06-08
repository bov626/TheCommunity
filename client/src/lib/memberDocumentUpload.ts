import { saveClientDocument } from "@/lib/api";
import { inferMemberDocumentContentType } from "@/lib/memberDocumentFile";
import { uploadMemberDocumentFile } from "@/lib/memberDocumentStorage";
import {
  INTERVIEW_PREP_NOT_RESUME_MSG,
  isLikelyInterviewPrepFileName,
} from "@shared/memberDocumentValidation";

export type MemberDocType = "resume" | "cover-letter";

/** Upload or replace a member resume / cover letter. */
export async function uploadMemberDocument(
  memberId: string,
  documentType: MemberDocType,
  file: File,
) {
  if (isLikelyInterviewPrepFileName(file.name)) {
    throw new Error(INTERVIEW_PREP_NOT_RESUME_MSG);
  }
  const contentType = inferMemberDocumentContentType(file);
  const fileUrl = await uploadMemberDocumentFile(memberId, documentType, file);

  return saveClientDocument(memberId, {
    document_type: documentType,
    object_path: fileUrl,
    file_name: file.name,
    content_type: contentType,
  });
}
