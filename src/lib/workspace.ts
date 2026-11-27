export type WorkspaceRecord = {
  id: string;
  name: string;
  created_by: string;
};

export type WorkspaceMembership = {
  workspace_id: string;
  user_id: string;
  membership_role: "owner" | "member";
};

export function selectAuthorizedWorkspace(workspaces: WorkspaceRecord[], memberships: WorkspaceMembership[], userId: string) {
  const visibleWorkspace = workspaces[0];
  if (!visibleWorkspace) return null;

  return {
    ...visibleWorkspace,
    membershipRole: memberships.find((membership) => membership.workspace_id === visibleWorkspace.id && membership.user_id === userId)?.membership_role ?? null,
  };
}

export function shouldCreateWorkspace(workspaces: WorkspaceRecord[]) {
  return workspaces.length === 0;
}

export function getWorkspaceErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "We could not load your FlowDesk workspace. Please try again.";
}
