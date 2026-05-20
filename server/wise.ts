/**
 * Wise API client for syncing actual payouts into the app.
 * Payout history uses Wise as the source of truth: we fetch sent transfers
 * and store them as applier_earnings with wise_transfer_id set.
 * Matching is by Wise recipient ID (targetAccount) -> we fetch recipients and match
 * their handle/accountSummary to applier.wise_handle so you don't need to put email in reference.
 */

// Production: api.wise.com. Legacy: api.transferwise.com. Override with WISE_API_URL.
const WISE_API_BASE =
  process.env.WISE_API_URL || "https://api.wise.com";

export type WiseTransfer = {
  id: number;
  status: string;
  targetAccount: number;
  sourceValue?: number;
  targetValue?: number;
  sourceCurrency?: string;
  targetCurrency?: string;
  created?: string;
  details?: { reference?: string };
};

export type WiseRecipient = {
  id: number;
  name?: { fullName?: string; givenName?: string; familyName?: string };
  accountSummary?: string;
  longAccountSummary?: string;
  displayFields?: { key?: string; label?: string; value?: string }[];
  details?: { email?: string; [k: string]: unknown };
};

/**
 * Fetch outgoing transfers from Wise for the given profile.
 * Status "outgoing_payment_sent" = actually sent to recipient.
 */
export async function fetchWiseTransfers(options: {
  profileId: string;
  token: string;
  status?: string;
  createdDateStart?: string; // ISO date or datetime
  createdDateEnd?: string;
  limit?: number;
  offset?: number;
}): Promise<WiseTransfer[]> {
  const { profileId, token, status = "outgoing_payment_sent", limit = 100, offset = 0 } = options;
  const params = new URLSearchParams();
  params.set("profile", profileId);
  params.set("status", status);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  if (options.createdDateStart) params.set("createdDateStart", options.createdDateStart);
  if (options.createdDateEnd) params.set("createdDateEnd", options.createdDateEnd);

  const url = `${WISE_API_BASE}/v1/transfers?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Wise API ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  if (Array.isArray(data)) return data;
  if (data?.content && Array.isArray(data.content)) return data.content;
  return [];
}

/**
 * Fetch all recipient accounts for the profile. Used to map transfer.targetAccount
 * to our appliers by matching recipient handle/accountSummary to applier.wise_handle.
 */
export async function fetchWiseRecipients(options: {
  profileId: string;
  token: string;
}): Promise<WiseRecipient[]> {
  const { profileId, token } = options;
  const out: WiseRecipient[] = [];
  let seekPosition: number | null = null;
  // Wise docs indicate v2/accounts defaults to a maximum of 20 per page.
  // Use 20 and paginate via seekPositionForNext.
  const size = 20;
  for (;;) {
    const params = new URLSearchParams();
    params.set("profileId", profileId);
    params.set("size", String(size));
    if (seekPosition != null) params.set("seekPosition", String(seekPosition));
    const url = `${WISE_API_BASE}/v2/accounts?${params.toString()}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Wise recipients API error ${res.status}: ${text}`);
    }
    const data = (await res.json()) as {
      content?: WiseRecipient[];
      seekPositionForNext?: number | null;
    };
    const list = data.content ?? [];
    out.push(...list);
    seekPosition = data.seekPositionForNext ?? null;
    if (list.length === 0 || seekPosition == null) break;
  }
  return out;
}

/** Normalize a handle for matching: lowercase, strip leading @ */
export function normalizeWiseHandle(h: string): string {
  return (h || "").replace(/^@/, "").toLowerCase().trim();
}

/** Recursively extract all non-empty strings from an object (catches any field Wise returns). */
function extractAllStrings(obj: unknown, out: string[]): void {
  if (typeof obj === "string") {
    const s = (obj || "").trim();
    if (s.length > 0) out.push(s);
    return;
  }
  if (Array.isArray(obj)) {
    for (const x of obj) extractAllStrings(x, out);
    return;
  }
  if (obj && typeof obj === "object") {
    for (const v of Object.values(obj)) extractAllStrings(v, out);
  }
}

/**
 * From a Wise recipient, collect ALL strings we can match (name, accountSummary, displayFields, details, etc).
 * Extracts everything so we don't miss fields like accountHolderName that vary by account type.
 */
export function recipientMatchKeys(r: WiseRecipient): string[] {
  const raw: string[] = [];
  extractAllStrings(r, raw);
  return [...new Set(raw.map((k) => normalizeWiseHandle(k)).filter((k) => k.length > 1))];
}

/** Extract words from a string, normalizing (lowercase, strip punctuation). */
function extractWords(s: string): Set<string> {
  const cleaned = (s || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();
  return new Set(cleaned.split(/\s+/).filter(Boolean));
}

/**
 * Check if recipient name (e.g. "Jan Carlo Pacalda Gaid") matches applier
 * (first_name + last_name) when Wise uses full names with middle names.
 */
export function recipientNameMatchesApplier(
  recipientKeys: string[],
  applierFirstName: string,
  applierLastName: string,
): boolean {
  const lastNorm = normalizeWiseHandle(applierLastName);
  const firstWords = applierFirstName
    .split(/\s+/)
    .map((w) => normalizeWiseHandle(w))
    .filter(Boolean);
  if (!lastNorm) return false;
  for (const key of recipientKeys) {
    const words = extractWords(key);
    if (!words.has(lastNorm)) continue;
    const hasFirst = firstWords.length === 0 || firstWords.some((w) => words.has(w));
    if (hasFirst) return true;
  }
  return false;
}

/**
 * Fallback: key contains last name and at least one first-name word (substring match).
 * Handles "REBAULA, Edrian John" or "Account: Edrian John Rebaula" formats.
 */
export function recipientKeyContainsApplier(
  recipientKeys: string[],
  applierFirstName: string,
  applierLastName: string,
): boolean {
  const lastNorm = normalizeWiseHandle(applierLastName);
  const firstWords = applierFirstName
    .split(/\s+/)
    .map((w) => normalizeWiseHandle(w))
    .filter(Boolean);
  if (!lastNorm) return false;
  for (const key of recipientKeys) {
    const keyNorm = key.toLowerCase();
    if (!keyNorm.includes(lastNorm)) continue;
    const hasFirst = firstWords.length === 0 || firstWords.some((w) => keyNorm.includes(w));
    if (hasFirst) return true;
  }
  return false;
}
