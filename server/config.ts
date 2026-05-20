/** True when building UI without a Supabase project configured yet. */
export function isUiPreviewMode(): boolean {
  if (process.env.UI_PREVIEW_MODE === "true") return true;
  if (process.env.UI_PREVIEW_MODE === "false") return false;
  return !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY;
}
