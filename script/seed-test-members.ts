/**
 * Creates two local test members (Auth + members row, same UUID).
 *
 * Usage (from community-hub/):
 *   npm run seed:test-members
 *
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
 */
import "dotenv/config";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { normalizeSupabaseUrl } from "../shared/supabaseUrl";

const TEST1_ID = "00000000-0000-4000-8000-000000000101";
const TEST2_ID = "00000000-0000-4000-8000-000000000102";

const TEST_USERS = [
  {
    id: TEST1_ID,
    email: "test1@jumpseatcommunity.com",
    password: "TestMember1!",
    first_name: "Test",
    last_name: "One",
    questionnaire_completed: false,
    call_booked: false,
    tour_completed: false,
    onboarding_transcript: null as string | null,
  },
  {
    id: TEST2_ID,
    email: "test2@jumpseatcommunity.com",
    password: "TestMember2!",
    first_name: "Test",
    last_name: "Two",
    questionnaire_completed: true,
    call_booked: false,
    tour_completed: false,
    onboarding_transcript: JSON.stringify({
      answers: {
        bestJob: "Product lead at a Series B startup",
        careerChoice: "Followed a mentor into product after consulting",
        mentors: "Former VP Product at Acme Corp",
        colleaguesComeToYouFor: "Roadmap prioritization and stakeholder updates",
        targetRoles: "Senior Product Manager, Group PM",
        careerHistory: "Consulting → APM → PM → Senior PM",
        impactPerRole: "Launched billing revamp that cut churn 12%",
        impactMetrics: "12% churn reduction, $1.2M ARR retained",
        anythingElse: "Seeded test account for admin review",
      },
      totalPoints: 1200,
      tier: "Main Character Energy",
      linkedIn: "https://linkedin.com/in/test-two",
      submittedAt: "2026-05-23T12:00:00.000Z",
    }),
  },
] as const;

function createAdminClient(): SupabaseClient {
  const rawUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!rawUrl || !serviceKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  }
  if (serviceKey.includes("anon") || serviceKey.length < 100) {
    console.warn(
      "Warning: SUPABASE_SERVICE_ROLE_KEY may be the anon key. Use the service_role secret from Project Settings → API.",
    );
  }

  const url = normalizeSupabaseUrl(rawUrl);
  if (!url) {
    throw new Error(
      "Invalid SUPABASE_URL in .env. Use https://YOUR_PROJECT_REF.supabase.co (no /rest/v1).",
    );
  }
  console.log(`Using Supabase: ${url}\n`);

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function findUserByEmail(
  supabase: SupabaseClient,
  email: string,
): Promise<User | null> {
  let page = 1;
  const perPage = 200;
  const target = email.toLowerCase();

  while (page <= 10) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find((u) => u.email?.toLowerCase() === target);
    if (match) return match;
    if (data.users.length < perPage) break;
    page += 1;
  }
  return null;
}

async function ensureAuthUser(
  supabase: SupabaseClient,
  user: (typeof TEST_USERS)[number],
): Promise<User> {
  const existing = await findUserByEmail(supabase, user.email);

  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: {
        first_name: user.first_name,
        last_name: user.last_name,
      },
    });
    if (error) throw error;
    console.log(`Updated Auth user: ${user.email} (${data.user.id})`);
    return data.user;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    id: user.id,
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: {
      first_name: user.first_name,
      last_name: user.last_name,
    },
  });

  if (error) {
    throw error;
  }

  console.log(`Created Auth user: ${user.email} (${data.user.id})`);
  return data.user;
}

async function main() {
  const supabase = createAdminClient();

  console.log("Seeding Community Hub test members...\n");

  for (const user of TEST_USERS) {
    let authUser: User;
    try {
      authUser = await ensureAuthUser(supabase, user);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`Auth failed for ${user.email}:`, message);
      console.error(
        "\nCheck .env:\n  SUPABASE_URL=https://YOUR_REF.supabase.co\n  SUPABASE_SERVICE_ROLE_KEY=<service_role secret, not anon>\n",
      );
      process.exit(1);
    }

    const memberId = authUser.id;

    const { error: memberError } = await supabase.from("members").upsert(
      {
        id: memberId,
        email: user.email.toLowerCase(),
        first_name: user.first_name,
        last_name: user.last_name,
        status: "onboarding",
        daily_application_target: 10,
        questionnaire_completed: user.questionnaire_completed,
        call_booked: user.call_booked,
        tour_completed: user.tour_completed,
        onboarding_transcript: user.onboarding_transcript,
      },
      { onConflict: "id" },
    );

    if (memberError) {
      console.error(`members upsert failed for ${user.email}:`, memberError.message);
      if (memberError.message.includes("questionnaire_completed")) {
        console.error(
          "\nRun supabase/migrations/20250523_members_onboarding_columns.sql in the SQL editor first.",
        );
      }
      process.exit(1);
    }
    console.log(`Upserted members row: ${user.email}`);
    console.log(
      `  onboarding: questionnaire=${user.questionnaire_completed} call=${user.call_booked} tour=${user.tour_completed}\n`,
    );

    const { error: docsError } = await supabase
      .from("member_documents")
      .delete()
      .eq("member_id", memberId);
    if (docsError) {
      console.warn(
        `  Could not clear member_documents for ${user.email}:`,
        docsError.message,
      );
    } else {
      console.log(`  Cleared member_documents (no default resume)`);
    }

    const { error: profileError } = await supabase
      .from("members")
      .update({
        resume_url: null,
        cover_letter_url: null,
        resume_text: null,
        cover_letter_text: null,
      })
      .eq("id", memberId);
    if (profileError) {
      console.warn(
        `  Could not reset document fields for ${user.email}:`,
        profileError.message,
      );
    }
  }

  console.log("Done. Log in at http://localhost:5173\n");
  console.log("| Account | Email | Password |");
  console.log("|--------|-------|----------|");
  for (const u of TEST_USERS) {
    console.log(`| ${u.first_name} ${u.last_name} | ${u.email} | ${u.password} |`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
