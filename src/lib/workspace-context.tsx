"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getDataMode } from "@/lib/app-config";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { getWorkspaceErrorMessage, selectAuthorizedWorkspace, shouldCreateWorkspace, type WorkspaceRecord } from "@/lib/workspace";

type WorkspaceContextValue = {
  user: User | null;
  workspace: (WorkspaceRecord & { membershipRole: "owner" | "member" | null }) | null;
  membershipRole: "owner" | "member" | null;
  loading: boolean;
  error: string | null;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const initializationByUser = new Map<string, Promise<WorkspaceRecord>>();

async function loadOrCreateWorkspace(user: User) {
  const existingRequest = initializationByUser.get(user.id);
  if (existingRequest) return existingRequest;

  const request = (async () => {
    const client = getSupabaseBrowserClient();
    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("id, display_name, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profile) {
      const displayName = typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : user.email?.split("@")[0] ?? "FlowDesk user";
      const { error: profileInsertError } = await client.from("profiles").insert({
        id: user.id,
        display_name: displayName.slice(0, 120),
        role: "team_member",
      });
      if (profileInsertError) throw profileInsertError;
    }

    const { data: visibleWorkspaces, error: workspaceError } = await client
      .from("workspaces")
      .select("id, name, created_by")
      .order("created_at", { ascending: true })
      .limit(1);

    if (workspaceError) throw workspaceError;

    if (!shouldCreateWorkspace(visibleWorkspaces ?? [])) {
      return visibleWorkspaces![0] as WorkspaceRecord;
    }

    // Re-read immediately before creation so repeated refreshes do not create
    // another workspace after the first request has completed.
    const { data: recheckedWorkspaces, error: recheckError } = await client
      .from("workspaces")
      .select("id, name, created_by")
      .order("created_at", { ascending: true })
      .limit(1);

    if (recheckError) throw recheckError;
    if (!shouldCreateWorkspace(recheckedWorkspaces ?? [])) return recheckedWorkspaces![0] as WorkspaceRecord;

    const { data: createdWorkspace, error: createError } = await client.rpc("create_workspace", {
      workspace_name: "FlowDesk workspace",
    });

    if (createError) throw createError;
    if (!createdWorkspace?.id) throw new Error("Workspace creation returned no workspace ID.");
    return createdWorkspace as WorkspaceRecord;
  })();

  initializationByUser.set(user.id, request);
  try {
    return await request;
  } catch (error) {
    initializationByUser.delete(user.id);
    throw error;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [workspace, setWorkspace] = useState<(WorkspaceRecord & { membershipRole: "owner" | "member" | null }) | null>(null);
  const [loading, setLoading] = useState(getDataMode() === "supabase");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getDataMode() === "local" || authLoading) return;
    if (!user) {
      return;
    }

    let active = true;
    window.setTimeout(() => {
      if (active) {
        setLoading(true);
        setError(null);
      }
    }, 0);

    loadOrCreateWorkspace(user).then(async (workspaceRecord) => {
      const client = getSupabaseBrowserClient();
      const { data: memberships, error: membershipError } = await client
        .from("workspace_memberships")
        .select("workspace_id, user_id, membership_role")
        .eq("workspace_id", workspaceRecord.id)
        .eq("user_id", user.id);

      if (membershipError) throw membershipError;
      const authorizedWorkspace = selectAuthorizedWorkspace([workspaceRecord], memberships ?? [], user.id);
      if (!authorizedWorkspace || !authorizedWorkspace.membershipRole) throw new Error("Your session cannot access the initialized workspace.");
      if (active) setWorkspace(authorizedWorkspace);
    }).catch((workspaceError: unknown) => {
      if (active) setError(getWorkspaceErrorMessage(workspaceError));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [authLoading, user]);

  const value = useMemo<WorkspaceContextValue>(() => ({ user, workspace, membershipRole: workspace?.membershipRole ?? null, loading, error }), [error, loading, user, workspace]);
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
