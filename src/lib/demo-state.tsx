"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onboardingSteps } from "@/lib/onboarding";

export type DemoProject = { id: string; name: string; description: string; createdAt: string };
export type DemoInvitation = { id: string; email: string; status: "Simulated"; createdAt: string };
export type DemoEvent = { type: "workspace_created" | "profile_completed" | "project_created" | "teammate_invited" | "onboarding_completed"; timestamp: string; metadata: Record<string, string> };
export type DemoState = {
  completedStepIds: number[];
  projects: DemoProject[];
  invitations: DemoInvitation[];
  events: DemoEvent[];
  user: { name: string; role: string };
  workspace: { name: string };
};

const STORAGE_KEY = "flowdesk-demo-state";
const initialState: DemoState = {
  completedStepIds: [1],
  projects: [],
  invitations: [],
  events: [{ type: "workspace_created", timestamp: "synthetic-initial-state", metadata: { synthetic: "true", userId: "alex-demo" } }],
  user: { name: "Alex Rivera", role: "Workspace admin" },
  workspace: { name: "FlowDesk workspace" },
};

type DemoContextValue = DemoState & {
  hydrated: boolean;
  toggleStep: (stepId: number) => void;
  createProject: (name: string, description: string) => DemoProject | null;
  inviteTeammate: (email: string) => DemoInvitation | null;
  resetDemo: () => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(initialState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const hydrationTimer = window.setTimeout(() => {
      const savedState = window.localStorage.getItem(STORAGE_KEY);
      if (savedState) {
        try { setState({ ...initialState, ...JSON.parse(savedState) }); } catch { window.localStorage.removeItem(STORAGE_KEY); }
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(hydrationTimer);
  }, []);

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, state]);

  const value = useMemo<DemoContextValue>(() => ({
    ...state,
    hydrated,
    toggleStep: (stepId) => setState((current) => {
      const isCompleting = !current.completedStepIds.includes(stepId);
      if (!isCompleting) return { ...current, completedStepIds: current.completedStepIds.filter((id) => id !== stepId) };
      const eventType = stepId === 2 ? "profile_completed" : stepId === 5 ? "onboarding_completed" : null;
      const alreadyRecorded = eventType ? current.events.some((event) => event.type === eventType) : true;
      return { ...current, completedStepIds: [...current.completedStepIds, stepId], events: eventType && !alreadyRecorded ? [...current.events, { type: eventType, timestamp: new Date().toISOString(), metadata: { synthetic: "true", userId: "alex-demo" } }] : current.events };
    }),
    createProject: (name, description) => {
      const trimmedName = name.trim();
      if (!trimmedName) return null;
      if (state.projects.some((item) => item.name.toLowerCase() === trimmedName.toLowerCase())) return null;
      const project = { id: crypto.randomUUID(), name: trimmedName, description: description.trim(), createdAt: new Date().toISOString() };
      setState((current) => ({ ...current, projects: [...current.projects, project], completedStepIds: current.completedStepIds.includes(4) ? current.completedStepIds : [...current.completedStepIds, 4], events: [...current.events, { type: "project_created", timestamp: project.createdAt, metadata: { projectId: project.id, synthetic: "true" } }] }));
      return project;
    },
    inviteTeammate: (email) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || state.invitations.some((item) => item.email === normalizedEmail)) return null;
      const invitation = { id: crypto.randomUUID(), email: normalizedEmail, status: "Simulated" as const, createdAt: new Date().toISOString() };
      setState((current) => ({ ...current, invitations: [...current.invitations, invitation], completedStepIds: current.completedStepIds.includes(3) ? current.completedStepIds : [...current.completedStepIds, 3], events: [...current.events, { type: "teammate_invited", timestamp: invitation.createdAt, metadata: { email: normalizedEmail, synthetic: "true" } }] }));
      return invitation;
    },
    resetDemo: () => { setState(initialState); window.localStorage.removeItem(STORAGE_KEY); },
  }), [hydrated, state]);

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemoState() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("useDemoState must be used inside DemoStateProvider");
  return context;
}

export { initialState, onboardingSteps };
