-- Grant the authenticated role only the table operations already constrained
-- by the policies in the initial FlowDesk schema. RLS remains authoritative.
-- No privileges are granted to anon.

grant select, insert, update on public.profiles to authenticated;
grant select, update on public.workspaces to authenticated;
grant select on public.workspace_memberships to authenticated;
grant select, insert, update on public.projects to authenticated;
grant select, insert on public.invitations to authenticated;
grant select, insert, update on public.onboarding_progress to authenticated;
grant select on public.product_events to authenticated;
grant select on public.workspace_activation to authenticated;
