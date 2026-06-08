/** Interview prep PDFs must not be stored as resume / cover letter. */
export function isLikelyInterviewPrepFileName(fileName: string): boolean {
  const name = fileName.trim();
  if (!name) return false;
  return (
    /^Interview_Prep_/i.test(name) ||
    /interview[\s_-]*prep/i.test(name)
  );
}

export const INTERVIEW_PREP_NOT_RESUME_MSG =
  "Interview prep documents belong on the Interviews page, not in Documents. Upload your resume (PDF, DOC, or DOCX).";

export function filterMemberDocumentsForGarage<
  T extends { document_type?: string; file_name?: string | null },
>(docs: T[]): T[] {
  return docs.filter((doc) => {
    const type = String(doc.document_type ?? "");
    if (type !== "resume" && type !== "cover-letter") return true;
    return !isLikelyInterviewPrepFileName(doc.file_name ?? "");
  });
}

/** Resume text synced from a prep PDF should not count as a real resume. */
export function isLikelyInterviewPrepResumeText(text: string): boolean {
  const sample = text.trim().slice(0, 800);
  if (!sample) return false;
  return (
    /^##\s*COMPANY SNAPSHOT/im.test(sample) ||
    /interview prep/i.test(sample)
  );
}

export function isGarageResumeDocument(
  doc: { document_type?: string; file_name?: string | null; object_path?: string | null; file_url?: string | null },
): boolean {
  if (String(doc.document_type) !== "resume") return false;
  const path = doc.object_path?.trim() || doc.file_url?.trim();
  if (!path) return false;
  return !isLikelyInterviewPrepFileName(doc.file_name ?? "");
}
