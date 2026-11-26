"use client";

import { getActivationLabel, getNextRecommendation, isActivated, onboardingSteps } from "@/lib/onboarding";
import { useDemoState } from "@/lib/demo-state";
import styles from "../section.module.css";

export default function AnalyticsPage() {
  const { completedStepIds, projects, invitations, events } = useDemoState();
  const activation = { firstProjectCreated: projects.length > 0, teammateInvited: invitations.length > 0 };
  const recommendation = getNextRecommendation(completedStepIds);
  return <div className={styles.page}><p className={styles.eyebrow}>Synthetic demo analytics</p><h1>Analytics</h1><p className={styles.lead}>Local event history only. These are not real customer metrics.</p><div className={styles.metricGrid}><div className={styles.metricCard}><span>Checklist completion</span><strong>{Math.round((completedStepIds.length / onboardingSteps.length) * 100)}%</strong></div><div className={styles.metricCard}><span>Activation status</span><strong>{getActivationLabel(activation)}</strong></div><div className={styles.metricCard}><span>Next action</span><strong>{recommendation.title}</strong></div></div><section className={styles.card} style={{ marginTop: 22 }}><h2>Synthetic event history</h2>{events.length ? <div className={styles.list}>{events.slice().reverse().map((event, index) => <div className={styles.listItem} key={`${event.type}-${event.timestamp}-${index}`}><strong>{event.type}</strong><span>{event.timestamp === "synthetic-initial-state" ? "Initial synthetic state" : new Date(event.timestamp).toLocaleString()}</span><span className={styles.badge}>Synthetic</span></div>)}</div> : <p className={styles.lead}>No events recorded.</p>}</section><p className={styles.lead} style={{ marginTop: 18 }}>{isActivated(activation) ? "Activation conditions are met in this synthetic demo." : "Activation is unavailable until a project and a teammate invitation exist."}</p></div>;
}
