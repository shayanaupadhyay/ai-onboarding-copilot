import { createClient } from "@supabase/supabase-js";

const url = process.env.FLOWDESK_TEST_SUPABASE_URL?.trim();
const key = process.env.FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY?.trim();
const email = process.env.FLOWDESK_TEST_USER_EMAIL?.trim();
const password = process.env.FLOWDESK_TEST_USER_PASSWORD;
const expectedHost = process.env.FLOWDESK_TEST_SUPABASE_HOST?.trim();

function required(name: string, value: string | undefined) { if (!value) throw new Error(`${name} is required in the local environment.`); return value; }
function assertTestProject(value: string) { const host = new URL(value).host; if (expectedHost && host !== expectedHost) throw new Error(`Refusing to run: URL host does not match FLOWDESK_TEST_SUPABASE_HOST (${host}).`); if (host === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.local").host) throw new Error("Refusing to run: test URL matches the application's configured Supabase host."); }
function pass(name: string, detail: string) { console.log(`PASS | ${name} | ${detail}`); }
function fail(name: string, detail: string): never { throw new Error(`FAIL | ${name} | ${detail}`); }
async function alignToStableMinute() {
  const second = new Date().getUTCSeconds();
  if (second > 10) {
    const waitMs = (60 - second) * 1000 + 250;
    console.log(`INFO | timing | Waiting ${Math.ceil(waitMs / 1000)} seconds for a fresh UTC minute.`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

async function main() {
  const testUrl = required("FLOWDESK_TEST_SUPABASE_URL", url); const testKey = required("FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY", key);
  const testEmail = required("FLOWDESK_TEST_USER_EMAIL", email); const testPassword = required("FLOWDESK_TEST_USER_PASSWORD", password);
  assertTestProject(testUrl);
  await alignToStableMinute();
  const client = createClient(testUrl, testKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await client.auth.signInWithPassword({ email: testEmail, password: testPassword });
  if (signInError) fail("authenticated setup", "The disposable test user could not sign in.");
  const reservations: { allowed: boolean; reason: string; retry_after_seconds: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const { data, error } = await client.rpc("reserve_copilot_request").maybeSingle() as { data: { allowed: boolean; reason: string; retry_after_seconds: number } | null; error: { message: string } | null };
    if (error || !data) fail(`reservation ${i + 1}`, "RPC failed or returned no result.");
    reservations.push(data);
  }
  if (reservations.slice(0, 5).some((item) => !item.allowed)) fail("five allowed reservations", "One of the first five reservations was rejected.");
  pass("five allowed reservations", "The first five reservations were accepted.");
  if (reservations[5].allowed || reservations[5].reason !== "USER_MINUTE_LIMIT") fail("sixth reservation", "The sixth reservation was not rejected by the per-minute limit.");
  pass("sixth reservation rejected", "The per-user minute limit returned USER_MINUTE_LIMIT.");
  const { data: repeat, error: repeatError } = await client.rpc("reserve_copilot_request").maybeSingle() as { data: { allowed: boolean; reason: string } | null; error: { message: string } | null };
  if (repeatError || !repeat || repeat.allowed || repeat.reason !== "USER_MINUTE_LIMIT") fail("rejected request does not increment", "A following reservation did not remain rejected in the same window.");
  pass("rejected request does not increment", "A subsequent request remains rejected in the same minute.");
  console.log("INFO | next-minute check | Wait until the next UTC minute, then run this script again with the same disposable user; the first reservation should be allowed.");
  console.log("INFO | concurrency check | Run the documented two-session test with two independent authenticated clients; this script intentionally does not create parallel bursts.");
  console.log("INFO | credentials | Password and session tokens were not printed or stored.");
  await client.auth.signOut();
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Rate-limit test failed safely."); process.exitCode = 1; });
