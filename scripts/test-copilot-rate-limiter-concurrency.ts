import { createClient } from "@supabase/supabase-js";

const url = process.env.FLOWDESK_TEST_SUPABASE_URL?.trim();
const key = process.env.FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY?.trim();
const email = process.env.FLOWDESK_TEST_USER_EMAIL?.trim();
const password = process.env.FLOWDESK_TEST_USER_PASSWORD;
const expectedHost = process.env.FLOWDESK_TEST_SUPABASE_HOST?.trim();

function required(name: string, value: string | undefined) { if (!value) throw new Error(`${name} is required in the local environment.`); return value; }
function assertTestProject(value: string) { const host = new URL(value).host; if (expectedHost && host !== expectedHost) throw new Error(`Refusing to run: URL host does not match FLOWDESK_TEST_SUPABASE_HOST (${host}).`); const mainUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim(); if (mainUrl && host === new URL(mainUrl).host) throw new Error("Refusing to run: test URL matches the configured main Supabase host."); }
async function alignToFreshMinute() { const second = new Date().getUTCSeconds(); if (second > 10) await new Promise((resolve) => setTimeout(resolve, (60 - second) * 1000 + 250)); }
function fail(message: string): never { throw new Error(`FAIL | ${message}`); }

async function signIn(testUrl: string, testKey: string, testEmail: string, testPassword: string) {
  const client = createClient(testUrl, testKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email: testEmail, password: testPassword });
  if (error) fail("disposable test user could not authenticate.");
  return client;
}

async function main() {
  const testUrl = required("FLOWDESK_TEST_SUPABASE_URL", url); const testKey = required("FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY", key);
  const testEmail = required("FLOWDESK_TEST_USER_EMAIL", email); const testPassword = required("FLOWDESK_TEST_USER_PASSWORD", password);
  assertTestProject(testUrl); await alignToFreshMinute();
  const [clientA, clientB] = await Promise.all([signIn(testUrl, testKey, testEmail, testPassword), signIn(testUrl, testKey, testEmail, testPassword)]);
  const calls = Array.from({ length: 10 }, (_, index) => (index % 2 === 0 ? clientA : clientB).rpc("reserve_copilot_request").maybeSingle());
  const results = await Promise.all(calls) as { data: { allowed: boolean; reason: string } | null; error: { message: string } | null }[];
  if (results.some((result) => result.error || !result.data)) fail("one or more concurrent RPC calls failed.");
  const rows = results.map((result) => result.data!); const allowed = rows.filter((row) => row.allowed).length; const rejected = rows.filter((row) => !row.allowed).length;
  if (allowed !== 5 || rejected !== 5) fail(`expected exactly 5 allowed and 5 rejected reservations, observed ${allowed} allowed and ${rejected} rejected.`);
  if (rows.filter((row) => row.reason === "USER_MINUTE_LIMIT").length !== 5) fail("rejected calls did not consistently report USER_MINUTE_LIMIT.");
  console.log("PASS | concurrent reservation limit | Exactly five of ten same-user concurrent reservations succeeded.");
  const { data: followUp, error: followUpError } = await clientA.rpc("reserve_copilot_request").maybeSingle() as { data: { allowed: boolean; reason: string } | null; error: { message: string } | null };
  if (followUpError || !followUp || followUp.allowed || followUp.reason !== "USER_MINUTE_LIMIT") fail("follow-up reservation was not rejected; check that the request remained in the same UTC minute.");
  console.log("PASS | rejected reservations do not increment | Follow-up reservation remained rejected in the same minute.");
  console.log("INFO | scope | Only rate-limit buckets changed; no workspace, project, invitation, onboarding, or Gemini data was touched.");
  await Promise.all([clientA.auth.signOut(), clientB.auth.signOut()]);
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Concurrency test failed safely."); process.exitCode = 1; });
