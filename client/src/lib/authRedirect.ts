/** Where Supabase sends users after magic link / OTP email (must be allowlisted in the project). */
export function getAuthCallbackUrl(): string {
  return `${window.location.origin}/auth/callback`;
}
