"use client";

import { FormEvent, useState } from "react";
import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { useDemoState } from "@/lib/demo-state";
import { getDataMode } from "@/lib/app-config";
import { useDatabaseState } from "@/lib/database-context";
import { useWorkspace } from "@/lib/workspace-context";
import { getActivationLabel, getMockCopilotResponse, getNextRecommendation, isActivated, onboardingSteps } from "@/lib/onboarding";
import { formatCopilotText } from "@/lib/copilot-context";
import styles from "./page.module.css";

const sampleQuestions = ["What should I do first?", "How do I invite my team?", "What is a project template?"];
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; supported?: boolean };

export default function HomeDashboard() {
  const { completedStepIds, toggleStep, projects, invitations, user, workspace, resetDemo } = useDemoState();
  const database = useDatabaseState();
  const workspaceState = useWorkspace();
  const supabaseMode = getDataMode() === "supabase";
  const activeCompletedStepIds = supabaseMode ? database.completedStepIds : completedStepIds;
  const displayName = supabaseMode ? (workspaceState.user?.email ?? "Authenticated user") : user.name;
  const displayWorkspaceName = supabaseMode ? (workspaceState.workspace?.name ?? "FlowDesk workspace") : workspace.name;
  const [customQuestion, setCustomQuestion] = useState("");
  const [chatState, setChatState] = useState<"empty" | "loading" | "ready" | "error">("empty");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const activation = supabaseMode ? database.activation : { firstProjectCreated: projects.length > 0, teammateInvited: invitations.length > 0 };
  const recommendation = getNextRecommendation(activeCompletedStepIds, onboardingSteps, { activation, workspaceExists: Boolean(workspaceState.workspace) });
  const progress = Math.round((activeCompletedStepIds.length / onboardingSteps.length) * 100);
  const activationLabel = getActivationLabel(activation);

  async function askQuestion(question: string) {
    if (chatState === "loading") return;
    setMessages((current) => [...current, { id: Date.now(), role: "user", text: question }]);
    setChatState("loading");
    try {
      if (supabaseMode) {
        const response = await fetch("/api/copilot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
        const payload = await response.json() as { answer?: string; error?: string; code?: string };
        if (!response.ok || !payload.answer) throw new Error(payload.error ?? "The AI Copilot could not answer right now.");
        setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: formatCopilotText(payload.answer!), supported: true }]);
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        if (question.toLowerCase().includes("error")) throw new Error("demo response error");
        const response = getMockCopilotResponse(question, activeCompletedStepIds, recommendation);
        setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: response.answer, supported: response.supported }]);
      }
      setChatState("ready");
    } catch (error) { setChatState("error"); setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: error instanceof Error ? error.message : "The Copilot request failed.", supported: false }]); }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = customQuestion.trim();
    if (question) { askQuestion(question); setCustomQuestion(""); }
  }

  if (supabaseMode && database.loading) return <main className={styles.mainContent}><p className={styles.disclaimer}>Loading database-backed onboarding state…</p></main>;
  if (supabaseMode && database.error) return <main className={styles.mainContent}><p className={styles.errorState}>We could not load your database-backed onboarding state: {database.error}</p></main>;

  return (
    <main className={styles.mainContent} id="overview">
      <div className={styles.contentGrid}>
        <section className={styles.dashboardColumn}>
          <div className={styles.welcomeSection}>
            <div><p className={styles.eyebrow}>{supabaseMode ? "Database-backed workspace" : "Synthetic demo workspace"}</p><h1>Good morning, {displayName.split(" ")[0]} <span>✦</span></h1><p className={styles.welcomeCopy}>Let&apos;s get {displayWorkspaceName} ready for your team.</p><div className={styles.recommendation}><span className={styles.recommendationIcon}>→</span><div><p className={styles.recommendationLabel}>Recommended next action</p><strong>{recommendation.title}</strong><p>{recommendation.reason}</p><button className={styles.continueButton} onClick={() => document.getElementById(recommendation.stepId ? `onboarding-step-${recommendation.stepId}` : "checklist")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Continue setup <span>→</span></button></div></div></div>
            <div className={styles.welcomeIllustration} aria-hidden="true"><div className={styles.orbitOrbit} /><div className={styles.orbitCore}>✦</div><span className={styles.sparkleOne}>✦</span><span className={styles.sparkleTwo}>•</span></div>
          </div>
          <section className={styles.progressCard} aria-label="Onboarding progress"><div className={styles.progressHeader}><div><p className={styles.sectionEyebrow}>Checklist progress</p><h2>{activeCompletedStepIds.length} of {onboardingSteps.length} steps complete</h2></div><strong className={styles.progressPercent}>{progress}%</strong></div><div className={styles.progressTrack}><div className={styles.progressFill} style={{ width: `${progress}%` }} /></div><p className={styles.progressHint}>Progress reflects checklist state, not activation.</p><div className={styles.activationRow}><div><span className={styles.syntheticTag}>{supabaseMode ? "Database state" : "Synthetic demo state"}</span><strong>Product activation: {activationLabel}</strong></div><span className={styles.activationDetail}>{isActivated(activation) ? "Project + teammate recorded" : "Requires first project + teammate"}</span></div></section>
          <OnboardingChecklist steps={onboardingSteps} completedStepIds={activeCompletedStepIds} onToggle={(stepId) => { if (supabaseMode) void database.toggleStep(stepId); else toggleStep(stepId); }} onReset={resetDemo} showReset={!supabaseMode} />
        </section>
        <aside className={styles.copilotPanel} aria-label="AI Copilot chat">
          <div className={styles.copilotHeader}><div className={styles.copilotTitle}><div className={styles.copilotIcon}>✦</div><div><p className={styles.sectionEyebrow}>{supabaseMode ? "Gemini AI guide" : "Mock AI guide"}</p><h2>AI Copilot</h2></div></div><span className={styles.onlineStatus}><span /> {supabaseMode ? "Connected" : "Demo mode"}</span></div>
          <div className={styles.chatBody}>
            {chatState === "empty" && <div className={styles.emptyState}><div className={styles.emptyStateIcon}>✦</div><p>Ask your Copilot for a little direction. Responses use your demo role and onboarding state.</p></div>}
            {chatState !== "empty" && <>{messages.map((message) => message.role === "user" ? <div className={styles.userMessage} key={message.id}><p>{message.text}</p></div> : <div className={styles.botMessage} key={message.id}><div className={styles.botAvatar}>✦</div><div><p className={styles.messageLabel}>Copilot <span>{message.supported ? (supabaseMode ? "Gemini guidance" : "Demo guidance") : "Copilot error"}</span></p><p className={styles.messageText}>{message.text}</p></div></div>)}{chatState === "loading" && <div className={styles.loadingState}><span className={styles.loadingDots}>•••</span><p>Copilot is thinking about your onboarding state…</p></div>}{chatState === "error" && <div className={styles.errorState}><strong>Copilot request failed</strong><p>The specific safe error is shown in the conversation above. You can try again after correcting the configuration or provider issue.</p><button onClick={() => { const lastUserMessage = [...messages].reverse().find((message) => message.role === "user"); if (lastUserMessage) askQuestion(lastUserMessage.text); }}>Try again</button></div>}<p className={styles.tryAsking}>Try asking</p></>}
            {chatState === "empty" && <p className={styles.tryAsking}>Try asking</p>}<div className={styles.questionList}>{sampleQuestions.map((question) => <button key={question} className={styles.questionButton} onClick={() => askQuestion(question)}>{question}<span>↗</span></button>)}</div>
          </div>
          <form className={styles.chatForm} onSubmit={handleSubmit}><input value={customQuestion} onChange={(event) => setCustomQuestion(event.target.value)} placeholder="Ask Copilot anything..." aria-label="Ask Copilot a question" /><button type="submit" aria-label="Send question" disabled={chatState === "loading"}>↑</button></form><p className={styles.disclaimer}>{supabaseMode ? "AI guidance is grounded in your authorized FlowDesk workspace. It cannot change your data." : "Synthetic demo only — no external AI service is connected."}</p>
        </aside>
      </div>
    </main>
  );
}
