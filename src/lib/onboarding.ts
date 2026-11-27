export type OnboardingStep = {
  id: number;
  title: string;
  description: string;
  icon: string;
};

export type ActivationState = {
  firstProjectCreated: boolean;
  teammateInvited: boolean;
};

export type Recommendation = {
  title: string;
  reason: string;
  stepId: number | null;
};

export type RecommendationContext = {
  activation?: ActivationState;
  workspaceExists?: boolean;
};

export type CopilotResponse = {
  answer: string;
  supported: boolean;
};

export const onboardingSteps: OnboardingStep[] = [
  { id: 1, title: "Create your workspace", description: "Set up the home for your team and projects.", icon: "⌂" },
  { id: 2, title: "Complete your profile", description: "Add a few details so your team knows who you are.", icon: "◎" },
  { id: 3, title: "Invite a team member", description: "Bring a teammate into your onboarding workspace.", icon: "＋" },
  { id: 4, title: "Configure your first project", description: "Choose a project template and define your first goal.", icon: "▣" },
  { id: 5, title: "Complete onboarding", description: "Review your setup and get ready to make progress.", icon: "✦" },
];

export function getNextRecommendation(completedStepIds: number[], steps = onboardingSteps, context: RecommendationContext = {}): Recommendation {
  const workspaceReady = context.workspaceExists || completedStepIds.includes(1) || context.activation;
  if (context.activation && isActivated(context.activation)) {
    return { title: "Review your activated workspace", reason: "Your first project and simulated teammate invitation are recorded. Review your workspace or continue exploring FlowDesk.", stepId: null };
  }
  const nextStep = steps.find((step) => !completedStepIds.includes(step.id) && !(workspaceReady && step.id === 1));

  if (!nextStep) {
    return { title: "Review your workspace", reason: "Your checklist is complete. Take a moment to review your setup.", stepId: null };
  }

  return {
    title: nextStep.title,
    reason: `Complete this next to keep your onboarding moving toward your first team outcome.`,
    stepId: nextStep.id,
  };
}

export function isActivated(activation: ActivationState): boolean {
  return activation.firstProjectCreated && activation.teammateInvited;
}

export function getActivationLabel(activation: ActivationState): string {
  return isActivated(activation) ? "Activated" : "Not activated yet";
}

export function getMockCopilotResponse(
  question: string,
  completedStepIds: number[],
  recommendation: Recommendation,
): CopilotResponse {
  const normalizedQuestion = question.toLowerCase();
  const progressContext = completedStepIds.length
    ? `You have completed ${completedStepIds.length} onboarding step${completedStepIds.length === 1 ? "" : "s"}.`
    : "You have not completed an onboarding step yet.";
  const nextStep = recommendation.title;

  if (/(invite|teammate|team member|member|colleague|add.*person|add.*user)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} As FlowDesk's workspace admin, your next recommended action is ${nextStep}. Open Workspace settings, select Members, and choose Invite. This is demo guidance; I cannot perform the invitation.` };
  }
  if (/(workspace|work space|set up.*space|create.*space)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} To create your FlowDesk workspace, start with the workspace step and add your team details. Your next recommended action is ${nextStep}. This is demo guidance.` };
  }
  if (/(profile|about me|personal details|role)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} Complete your profile with your name and role so FlowDesk can tailor onboarding guidance. Your next recommended action is ${nextStep}. This is demo guidance.` };
  }
  if (/(project|template|first project)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} A FlowDesk project template provides a ready-made starting point for your team. Choose a template, configure your first project, and then move to ${nextStep}. This is demo guidance.` };
  }
  if (/(progress|how am i doing|what.*left|completed|finish)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} Your next recommended action is ${nextStep}. Checklist progress is separate from activation, which requires a first project and at least one invited teammate. This is demo guidance.` };
  }
  if (/(next|what.*do|where.*start|start)/.test(normalizedQuestion)) {
    return { supported: true, answer: `${progressContext} Your next recommended action is ${nextStep}. Completing it keeps your FlowDesk onboarding moving toward a first team outcome. This is demo guidance.` };
  }

  return {
    supported: false,
    answer: "I’m in synthetic demo mode, so I can currently help with workspace setup, profiles, projects, teammates, templates, progress, and next steps. I do not have enough local product knowledge to answer that question reliably yet.",
  };
}
