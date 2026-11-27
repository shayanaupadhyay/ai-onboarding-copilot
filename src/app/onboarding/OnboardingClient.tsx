"use client";

import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { useDemoState } from "@/lib/demo-state";
import { getNextRecommendation, onboardingSteps } from "@/lib/onboarding";
import { getDataMode } from "@/lib/app-config";
import { useDatabaseState } from "@/lib/database-context";
import styles from "../section.module.css";

export default function OnboardingClient() {
  const { completedStepIds, toggleStep, resetDemo } = useDemoState();
  const database = useDatabaseState();
  const dbCompleted = getDataMode() === "supabase" ? database.completedStepIds : completedStepIds;
  const recommendation = getNextRecommendation(dbCompleted, onboardingSteps, { workspaceExists: getDataMode() === "supabase" });
  const toggle = getDataMode() === "supabase" ? database.toggleStep : async (stepId: number) => toggleStep(stepId);
  return <div className={styles.page}><p className={styles.eyebrow}>FlowDesk setup · {getDataMode() === "supabase" ? "Database-backed" : "Synthetic demo"}</p><h1>Onboarding</h1><p className={styles.lead}>Complete the five setup steps. Project and invitation actions are persisted in the current FlowDesk data mode.</p>{database.error && getDataMode() === "supabase" && <p className={`${styles.notice} ${styles.error}`}>{database.error}</p>}<div className={styles.card} style={{ marginTop: 26 }}><h2>Recommended next step: {recommendation.title}</h2><p style={{ marginTop: 8 }}>{recommendation.reason}</p></div><OnboardingChecklist steps={onboardingSteps} completedStepIds={dbCompleted} onToggle={(stepId) => void toggle(stepId)} onReset={resetDemo} showReset={getDataMode() === "local"} /></div>;
}
