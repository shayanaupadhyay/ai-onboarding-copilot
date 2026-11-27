import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { buildCopilotPrompt, flowdeskHelpArticles, type CopilotContext } from "@/lib/copilot-context";
import { generateGeminiResponse, getCopilotErrorCode, getCopilotErrorStatus } from "@/lib/gemini-server";
import { rateLimitedCopilotResponse } from "@/lib/copilot-api";

const MAX_QUESTION_LENGTH = 500;

export async function POST(request: Request) {
  try {
    const body = await request.json() as { question?: unknown };
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question || question.length > MAX_QUESTION_LENGTH) return NextResponse.json({ error: "Ask a question between 1 and 500 characters.", code: "INVALID_REQUEST" }, { status: 400 });

    const supabase = await getSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) return NextResponse.json({ error: "Authentication is required to use the AI Copilot.", code: "AUTH_REQUIRED" }, { status: 401 });
    const { data: reservation, error: limiterError } = await supabase.rpc("reserve_copilot_request").maybeSingle() as { data: { allowed: boolean; retry_after_seconds: number; reason: string } | null; error: { message: string } | null };
    if (limiterError || !reservation) return NextResponse.json({ error: "The AI Copilot is temporarily unavailable. Please try again shortly.", code: "RATE_LIMITER_UNAVAILABLE" }, { status: 503 });
    if (!reservation.allowed) { const response = rateLimitedCopilotResponse(reservation); return NextResponse.json(response.body, { status: response.status, headers: response.headers }); }

    const { data: memberships, error: membershipError } = await supabase.from("workspace_memberships").select("workspace_id, membership_role").eq("user_id", user.id);
    if (membershipError) return NextResponse.json({ error: "We could not load your authorized workspace.", code: "WORKSPACE_LOOKUP_FAILED" }, { status: 500 });
    const workspaceId = memberships?.[0]?.workspace_id;
    if (!workspaceId) return NextResponse.json({ error: "No authorized FlowDesk workspace was found.", code: "WORKSPACE_FORBIDDEN" }, { status: 403 });

    const [workspaceResult, progressResult, projectsResult, invitationsResult, activationResult] = await Promise.all([
      supabase.from("workspaces").select("id, name").eq("id", workspaceId).maybeSingle(),
      supabase.from("onboarding_progress").select("step_id, completed_at").eq("workspace_id", workspaceId).eq("user_id", user.id),
      supabase.from("projects").select("name, description").eq("workspace_id", workspaceId).limit(20),
      supabase.from("invitations").select("email, status").eq("workspace_id", workspaceId).limit(20),
      supabase.from("workspace_activation").select("has_project, has_teammate_invitation, is_activated").eq("workspace_id", workspaceId).maybeSingle(),
    ]);
    const queryError = workspaceResult.error ?? progressResult.error ?? projectsResult.error ?? invitationsResult.error ?? activationResult.error;
    if (queryError || !workspaceResult.data) return NextResponse.json({ error: "We could not load the authorized onboarding context.", code: "CONTEXT_LOOKUP_FAILED" }, { status: 500 });
    const context: CopilotContext = {
      workspaceName: workspaceResult.data.name,
      completedStepIds: (progressResult.data ?? []).filter((step) => step.completed_at).map((step) => step.step_id),
      projects: projectsResult.data ?? [],
      invitations: invitationsResult.data ?? [],
      activation: { firstProjectCreated: activationResult.data?.has_project ?? false, teammateInvited: activationResult.data?.has_teammate_invitation ?? false },
      helpArticles: flowdeskHelpArticles,
    };
    const answer = await generateGeminiResponse(buildCopilotPrompt(question, context));
    return NextResponse.json({ answer, supported: true, source: "Gemini demo guidance" });
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "AI Copilot is temporarily unavailable.";
    const status = getCopilotErrorStatus(message);
    const code = getCopilotErrorCode(message);
    const error = status === 429 ? "The AI Copilot is temporarily rate-limited or its free-tier quota is unavailable. Please try again shortly." : status === 503 ? "Gemini is not configured yet. Add GEMINI_API_KEY to .env.local and restart the server." : code === "MODEL_UNAVAILABLE" ? "The configured Gemini model is unavailable for this project. Check the model name and free-tier access." : code === "PROVIDER_AUTH_ERROR" ? "Gemini rejected the server configuration. Check the API key and project access without sharing the key." : code === "NETWORK_ERROR" ? "The Gemini service could not be reached. Check your connection and try again." : "The AI Copilot provider could not answer right now. Please try again.";
    return NextResponse.json({ error, code }, { status });
  }
}
