"use client";

import type { OnboardingStep } from "@/lib/onboarding";
import styles from "./OnboardingChecklist.module.css";

type OnboardingChecklistProps = {
  steps: OnboardingStep[];
  completedStepIds: number[];
  onToggle: (stepId: number) => void;
  onReset: () => void;
  showReset?: boolean;
};

export function OnboardingChecklist({ steps, completedStepIds, onToggle, onReset, showReset = true }: OnboardingChecklistProps) {
  return (
    <section className={styles.section} id="checklist">
      <div className={styles.heading}>
        <div><p className={styles.eyebrow}>Getting started</p><h2>Your onboarding checklist</h2></div>
        {showReset && <button className={styles.resetButton} onClick={onReset}>Reset</button>}
      </div>
      <div className={styles.list}>
        {steps.map((step) => {
          const isComplete = completedStepIds.includes(step.id);
          return (
            <div className={`${styles.item} ${isComplete ? styles.complete : ""}`} key={step.id} id={`onboarding-step-${step.id}`}>
              <button className={`${styles.checkButton} ${isComplete ? styles.checkButtonComplete : ""}`} onClick={() => onToggle(step.id)} aria-label={`${isComplete ? "Mark incomplete" : "Complete"}: ${step.title}`}>
                {isComplete ? "✓" : ""}
              </button>
              <div className={styles.icon}>{step.icon}</div>
              <div className={styles.copy}><h3>{step.title}</h3><p>{step.description}</p></div>
              <button className={styles.actionButton} onClick={() => onToggle(step.id)}>{isComplete ? "Completed" : "Start step"}<span>→</span></button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
