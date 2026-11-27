import { createClient } from "@supabase/supabase-js";

const url = process.env.FLOWDESK_TEST_SUPABASE_URL;
const publishableKey = process.env.FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.FLOWDESK_TEST_USER_EMAIL;
const password = process.env.FLOWDESK_TEST_USER_PASSWORD;

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing ${name}. Set it only in the current PowerShell session.`);
  return value;
}

function createAuthenticatedClient() {
  return createClient(
    required("FLOWDESK_TEST_SUPABASE_URL", url),
    required("FLOWDESK_TEST_SUPABASE_PUBLISHABLE_KEY", publishableKey),
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

async function signInAndCreateWorkspace(client: ReturnType<typeof createAuthenticatedClient>) {
  const { data, error } = await client.auth.signInWithPassword({
    email: required("FLOWDESK_TEST_USER_EMAIL", email),
    password: required("FLOWDESK_TEST_USER_PASSWORD", password),
  });
  if (error || !data.session) throw new Error(`Test-user sign-in failed: ${error?.message ?? "No session returned"}`);

  const { data: workspace, error: rpcError } = await client.rpc("create_workspace", {
    workspace_name: "FlowDesk concurrency fixture",
  });
  if (rpcError || !workspace?.id) throw new Error(`create_workspace() failed: ${rpcError?.message ?? "No workspace returned"}`);
  return { client, workspaceId: workspace.id as string, userId: data.user.id };
}

async function signIn(client: ReturnType<typeof createAuthenticatedClient>) {
  const { data, error } = await client.auth.signInWithPassword({
    email: required("FLOWDESK_TEST_USER_EMAIL", email),
    password: required("FLOWDESK_TEST_USER_PASSWORD", password),
  });
  if (error || !data.session) throw new Error(`Test-user sign-in failed: ${error?.message ?? "No session returned"}`);
  return data.user;
}

async function main() {
  const testUrl = required("FLOWDESK_TEST_SUPABASE_URL", url);
  if (!testUrl.includes("supabase.co")) throw new Error("FLOWDESK_TEST_SUPABASE_URL does not look like a Supabase project URL.");
  if (testUrl === process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("Refusing to run: test URL matches the configured main-project URL.");

  const preflightClient = createAuthenticatedClient();
  const testUser = await signIn(preflightClient);
  const { data: existingWorkspaces, error: preflightError } = await preflightClient
    .from("workspaces")
    .select("id")
    .eq("created_by", testUser.id);
  await preflightClient.auth.signOut();
  if (preflightError) throw new Error(`Preflight workspace check failed: ${preflightError.message}`);
  if ((existingWorkspaces ?? []).length !== 0) throw new Error("Refusing to run: the disposable test user already has a workspace.");

  const first = createAuthenticatedClient();
  const second = createAuthenticatedClient();
  const [firstResult, secondResult] = await Promise.all([
    signInAndCreateWorkspace(first),
    signInAndCreateWorkspace(second),
  ]);

  const sameWorkspace = firstResult.workspaceId === secondResult.workspaceId;
  const verifier = firstResult.client;
  const { data: visibleWorkspaces, error: workspaceError } = await verifier
    .from("workspaces")
    .select("id")
    .eq("created_by", firstResult.userId);
  if (workspaceError) throw new Error(`Workspace verification failed: ${workspaceError.message}`);

  const workspaceIds = [...new Set((visibleWorkspaces ?? []).map((row) => row.id))];
  const { data: memberships, error: membershipError } = await verifier
    .from("workspace_memberships")
    .select("workspace_id, user_id, membership_role")
    .eq("user_id", firstResult.userId)
    .eq("membership_role", "owner");
  if (membershipError) throw new Error(`Membership verification failed: ${membershipError.message}`);

  const exactlyOneWorkspace = workspaceIds.length === 1;
  const exactlyOneOwner = (memberships ?? []).length === 1 && memberships[0].workspace_id === firstResult.workspaceId;
  if (!sameWorkspace || !exactlyOneWorkspace || !exactlyOneOwner) {
    throw new Error(`FAIL: sameWorkspace=${sameWorkspace}, workspaces=${workspaceIds.length}, ownerMemberships=${memberships?.length ?? 0}`);
  }

  console.log("PASS: two independent authenticated requests returned the same workspace ID; exactly one workspace and one owner membership exist for the disposable user.");
  console.log("The workspace ID and credentials were intentionally not printed.");
  await Promise.all([first.auth.signOut(), second.auth.signOut()]);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "FAIL: concurrency test could not complete.");
  process.exitCode = 1;
});
