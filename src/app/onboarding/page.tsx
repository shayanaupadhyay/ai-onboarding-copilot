"use client";

import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { useDemoState } from "@/lib/demo-state";
import { getNextRecommendation, onboardingSteps } from "@/lib/onboarding";
import styles from "../section.module.css";

export default function OnboardingPage() {
  const { completedStepIds, toggleStep, resetDemo } = useDemoState();
  const recommendation = getNextRecommendation(completedStepIds);
  return <div className={styles.page}><p className={styles.eyebrow}>FlowDesk setup · Synthetic demo</p><h1>Onboarding</h1><p className={styles.lead}>Complete the five setup steps. Creating a project and inviting a teammate are connected to real local demo actions.</p><div className={styles.card} style={{ marginTop: 26 }}><h2>Recommended next step: {recommendation.title}</h2><p style={{ marginTop: 8 }}>{recommendation.reason}</p></div><OnboardingChecklist steps={onboardingSteps} completedStepIds={completedStepIds} onToggle={toggleStep} onReset={resetDemo} /></div>;
}
