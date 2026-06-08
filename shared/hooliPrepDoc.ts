/** Static interview prep every member gets for the Hooli easter-egg application. */

export const HOOLI_PRESET_PREP_DOC = `## COMPANY SNAPSHOT
- **What they do:** Middle-out compression platform.
- **Culture:** Hoodies, free snacks, questionable ethics.

## QUESTIONS TO ASK
- How does the product team think about compression at scale?
- What would success look like in the first 90 days?`;

export function hooliPresetPrepFields(now = new Date().toISOString()) {
  return {
    prep_doc: HOOLI_PRESET_PREP_DOC,
    prep_doc_generated_at: now,
    prep_doc_reviewed_at: now,
  };
}

export function isHooliCompanyName(companyName?: string | null): boolean {
  return companyName?.trim().toLowerCase() === "hooli";
}
