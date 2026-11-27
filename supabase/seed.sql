-- Synthetic FlowDesk seed data.
-- Pass an explicitly selected Auth user ID; do not store it in Git:
-- psql "$DATABASE_URL" -v demo_user_id="<auth.users UUID>" -f supabase/seed.sql

\if :{?demo_user_id}
  select set_config('flowdesk.demo_user_id', :'demo_user_id', false);
\else
  \warn 'demo_user_id is required; no seed rows will be inserted.'
  \quit
\endif

do $$
declare
  demo_user_id uuid := current_setting('flowdesk.demo_user_id')::uuid;
  demo_workspace_id uuid := '10000000-0000-4000-8000-000000000001';
  demo_project_id uuid := '20000000-0000-4000-8000-000000000001';
begin
  if not exists (select 1 from auth.users where id = demo_user_id) then
    raise exception 'demo_user_id does not exist in auth.users; refusing to seed';
  end if;

  insert into public.profiles (id, display_name, role)
  values (demo_user_id, 'Alex Rivera', 'workspace_admin')
  on conflict (id) do update set display_name = excluded.display_name;

  insert into public.workspaces (id, name, created_by)
  values (demo_workspace_id, 'FlowDesk Demo Workspace', demo_user_id)
  on conflict (id) do update set name = excluded.name;

  insert into public.workspace_memberships (workspace_id, user_id, membership_role)
  values (demo_workspace_id, demo_user_id, 'owner')
  on conflict (workspace_id, user_id) do update set membership_role = 'owner';

  insert into public.projects (id, workspace_id, created_by, name, description)
  values (demo_project_id, demo_workspace_id, demo_user_id, 'FlowDesk Launch Plan', 'Synthetic project for onboarding verification.')
  on conflict (id) do update set name = excluded.name, description = excluded.description;

  insert into public.invitations (workspace_id, invited_by, email, status)
  values (demo_workspace_id, demo_user_id, 'teammate@example.test', 'simulated')
  on conflict (workspace_id, email) do update set status = 'simulated';

  insert into public.onboarding_progress (workspace_id, user_id, step_id, completed_at, completion_source)
  values
    (demo_workspace_id, demo_user_id, 1, now(), 'product_action'),
    (demo_workspace_id, demo_user_id, 4, now(), 'product_action')
  on conflict (workspace_id, user_id, step_id) do update set completed_at = excluded.completed_at, completion_source = excluded.completion_source;

  insert into public.product_events (workspace_id, user_id, event_type, metadata, dedupe_key)
  values
    (demo_workspace_id, demo_user_id, 'workspace_created', jsonb_build_object('synthetic', true), 'seed:workspace_created:' || demo_workspace_id),
    (demo_workspace_id, demo_user_id, 'project_created', jsonb_build_object('project_id', demo_project_id, 'synthetic', true), 'seed:project_created:' || demo_project_id),
    (demo_workspace_id, demo_user_id, 'teammate_invited', jsonb_build_object('email_domain', 'example.test', 'synthetic', true), 'seed:teammate_invited:' || demo_workspace_id)
  on conflict (dedupe_key) do update set metadata = excluded.metadata;
end $$;
