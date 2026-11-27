"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getDataMode } from "@/lib/app-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useWorkspace } from "@/lib/workspace-context";

export type DatabaseProject = { id: string; name: string; description: string; createdAt: string };
export type DatabaseInvitation = { id: string; email: string; status: string; createdAt: string };
export type DatabaseActivation = { firstProjectCreated: boolean; teammateInvited: boolean; isActivated: boolean };
type DatabaseContextValue = { loading: boolean; mutating: boolean; error: string | null; projects: DatabaseProject[]; invitations: DatabaseInvitation[]; completedStepIds: number[]; activation: DatabaseActivation; createProject: (name: string, description: string) => Promise<DatabaseProject | null>; inviteTeammate: (email: string) => Promise<DatabaseInvitation | null>; toggleStep: (stepId: number) => Promise<void>; refresh: () => Promise<void> };
const DatabaseContext = createContext<DatabaseContextValue | null>(null);
const messageFor = (error: unknown) => error instanceof Error && error.message ? error.message : "We could not load FlowDesk data. Please try again.";

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const { user, workspace, loading: workspaceLoading } = useWorkspace();
  const [loading, setLoading] = useState(getDataMode() === "supabase");
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<DatabaseProject[]>([]);
  const [invitations, setInvitations] = useState<DatabaseInvitation[]>([]);
  const [completedStepIds, setCompletedStepIds] = useState<number[]>([]);
  const [activation, setActivation] = useState<DatabaseActivation>({ firstProjectCreated: false, teammateInvited: false, isActivated: false });

  const refresh = useCallback(async () => {
    if (getDataMode() === "local" || !user || !workspace) return;
    setLoading(true); setError(null);
    try {
      const client = getSupabaseBrowserClient();
      const [projectResult, invitationResult, progressResult, activationResult] = await Promise.all([
        client.from("projects").select("id, name, description, created_at").eq("workspace_id", workspace.id).order("created_at", { ascending: false }),
        client.from("invitations").select("id, email, status, created_at").eq("workspace_id", workspace.id).order("created_at", { ascending: false }),
        client.from("onboarding_progress").select("step_id, completed_at").eq("workspace_id", workspace.id).eq("user_id", user.id),
        client.from("workspace_activation").select("has_project, has_teammate_invitation, is_activated").eq("workspace_id", workspace.id).maybeSingle(),
      ]);
      const firstError = projectResult.error ?? invitationResult.error ?? progressResult.error ?? activationResult.error;
      if (firstError) throw firstError;
      setProjects((projectResult.data ?? []).map((p) => ({ id: p.id, name: p.name, description: p.description, createdAt: p.created_at })));
      setInvitations((projectResult.error ? [] : invitationResult.data ?? []).map((i) => ({ id: i.id, email: i.email, status: i.status, createdAt: i.created_at })));
      setCompletedStepIds((progressResult.data ?? []).filter((s) => s.completed_at).map((s) => s.step_id));
      setActivation({ firstProjectCreated: activationResult.data?.has_project ?? false, teammateInvited: activationResult.data?.has_teammate_invitation ?? false, isActivated: activationResult.data?.is_activated ?? false });
    } catch (loadError) { setError(messageFor(loadError)); } finally { setLoading(false); }
  }, [user, workspace]);

  useEffect(() => {
    if (!workspaceLoading && user && workspace) window.setTimeout(() => void refresh(), 0);
  }, [refresh, user, workspace, workspaceLoading]);

  const value = useMemo<DatabaseContextValue>(() => ({
    loading, mutating, error, projects, invitations, completedStepIds, activation, refresh,
    createProject: async (name, description) => {
      const trimmedName = name.trim();
      if (mutating || !trimmedName || !user || !workspace || projects.some((p) => p.name.toLowerCase() === trimmedName.toLowerCase())) return null;
      setMutating(true);
      try {
        const client = getSupabaseBrowserClient();
        const { data, error: insertError } = await client.from("projects").insert({ workspace_id: workspace.id, created_by: user.id, name: trimmedName, description: description.trim() }).select("id, name, description, created_at").single();
        if (insertError) { setError(messageFor(insertError)); return null; }
        await client.from("onboarding_progress").upsert({ workspace_id: workspace.id, user_id: user.id, step_id: 4, completed_at: new Date().toISOString(), completion_source: "product_action" });
        await refresh();
        return { id: data.id, name: data.name, description: data.description, createdAt: data.created_at };
      } finally { setMutating(false); }
    },
    inviteTeammate: async (email) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (mutating || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !user || !workspace || invitations.some((i) => i.email === normalizedEmail)) return null;
      setMutating(true);
      try {
        const client = getSupabaseBrowserClient();
        const { data, error: insertError } = await client.from("invitations").insert({ workspace_id: workspace.id, invited_by: user.id, email: normalizedEmail, status: "simulated" }).select("id, email, status, created_at").single();
        if (insertError) { setError(messageFor(insertError)); return null; }
        await client.from("onboarding_progress").upsert({ workspace_id: workspace.id, user_id: user.id, step_id: 3, completed_at: new Date().toISOString(), completion_source: "product_action" });
        await refresh();
        return { id: data.id, email: data.email, status: data.status, createdAt: data.created_at };
      } finally { setMutating(false); }
    },
    toggleStep: async (stepId) => {
      if (!user || !workspace) return;
      const completed = completedStepIds.includes(stepId);
      const { error: progressError } = await getSupabaseBrowserClient().from("onboarding_progress").upsert({ workspace_id: workspace.id, user_id: user.id, step_id: stepId, completed_at: completed ? null : new Date().toISOString(), completion_source: "checklist" });
      if (progressError) { setError(messageFor(progressError)); return; }
      await refresh();
    },
  }), [activation, completedStepIds, error, invitations, loading, mutating, projects, refresh, user, workspace]);

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}
export function useDatabaseState() { const context = useContext(DatabaseContext); if (!context) throw new Error("useDatabaseState must be used inside DatabaseProvider"); return context; }
