-- FlowDesk AI Onboarding Copilot: initial schema
-- Apply only to a reviewed Supabase project. RLS is enabled on every app table.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 120),
  role text not null default 'team_member' check (role in ('workspace_admin', 'team_member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Required for safe workspace-scoped access. A user may belong to more than one workspace later,
-- but this MVP does not add billing, tenant administration, or invitation acceptance workflows.
create table public.workspace_memberships (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  membership_role text not null default 'member' check (membership_role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, name)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete restrict,
  email text not null check (email = lower(trim(email)) and position('@' in email) > 1),
  status text not null default 'simulated' check (status in ('simulated', 'accepted', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create table public.onboarding_progress (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_id smallint not null check (step_id between 1 and 5),
  completed_at timestamptz,
  completion_source text not null default 'checklist' check (completion_source in ('checklist', 'product_action')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id, step_id)
);

create table public.product_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null check (event_type in ('workspace_created', 'profile_completed', 'project_created', 'teammate_invited', 'onboarding_completed', 'copilot_question_asked', 'copilot_answer_received')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  dedupe_key text unique,
  created_at timestamptz not null default now()
);

create index workspace_memberships_user_idx on public.workspace_memberships(user_id);
create index projects_workspace_created_idx on public.projects(workspace_id, created_at desc);
create index invitations_workspace_created_idx on public.invitations(workspace_id, created_at desc);
create index onboarding_progress_user_idx on public.onboarding_progress(user_id, workspace_id);
create index product_events_workspace_created_idx on public.product_events(workspace_id, created_at desc);
create index product_events_user_created_idx on public.product_events(user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    raise exception 'profile role changes require a trusted server-side workflow';
  end if;
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger workspaces_set_updated_at before update on public.workspaces for each row execute function public.set_updated_at();
create trigger projects_set_updated_at before update on public.projects for each row execute function public.set_updated_at();
create trigger invitations_set_updated_at before update on public.invitations for each row execute function public.set_updated_at();
create trigger onboarding_progress_set_updated_at before update on public.onboarding_progress for each row execute function public.set_updated_at();
create trigger profiles_role_immutable before update on public.profiles for each row execute function public.prevent_profile_role_change();

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_memberships wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;

create or replace function public.create_workspace(workspace_name text)
returns public.workspaces
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_workspace public.workspaces;
begin
  if current_user_id is null then raise exception 'authentication is required'; end if;
  if workspace_name is null or char_length(trim(workspace_name)) not between 1 and 120 then raise exception 'workspace name must be between 1 and 120 characters'; end if;
  insert into public.workspaces (name, created_by) values (trim(workspace_name), current_user_id) returning * into created_workspace;
  insert into public.workspace_memberships (workspace_id, user_id, membership_role) values (created_workspace.id, current_user_id, 'owner');
  return created_workspace;
end;
$$;

create or replace function public.add_workspace_member(target_workspace_id uuid, target_user_id uuid)
returns public.workspace_memberships
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := (select auth.uid());
  created_membership public.workspace_memberships;
begin
  if current_user_id is null or target_user_id is null then raise exception 'authentication and target user are required'; end if;
  if not exists (select 1 from public.workspace_memberships where workspace_id = target_workspace_id and user_id = current_user_id and membership_role = 'owner') then raise exception 'only a workspace owner can add members'; end if;
  if not exists (select 1 from auth.users where id = target_user_id) then raise exception 'target user does not exist'; end if;
  insert into public.workspace_memberships (workspace_id, user_id, membership_role) values (target_workspace_id, target_user_id, 'member') on conflict (workspace_id, user_id) do nothing returning * into created_membership;
  if not found then select * into created_membership from public.workspace_memberships where workspace_id = target_workspace_id and user_id = target_user_id; end if;
  return created_membership;
end;
$$;

revoke all on function public.create_workspace(text) from public;
revoke all on function public.add_workspace_member(uuid, uuid) from public;
grant execute on function public.create_workspace(text) to authenticated;
grant execute on function public.add_workspace_member(uuid, uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.projects enable row level security;
alter table public.invitations enable row level security;
alter table public.onboarding_progress enable row level security;
alter table public.product_events enable row level security;

create policy profiles_select_self on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id = (select auth.uid()) and role = 'team_member');
create policy profiles_update_self on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy workspaces_select_member on public.workspaces for select to authenticated using (public.is_workspace_member(id));
-- No direct client INSERT policy. Use create_workspace().
create policy workspaces_update_owner on public.workspaces for update to authenticated using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));

create policy memberships_select_member on public.workspace_memberships for select to authenticated using (public.is_workspace_member(workspace_id));
-- Direct membership INSERT is intentionally unavailable to clients. Use add_workspace_member().

create policy projects_select_member on public.projects for select to authenticated using (public.is_workspace_member(workspace_id));
create policy projects_insert_member on public.projects for insert to authenticated with check (created_by = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy projects_update_creator on public.projects for update to authenticated using (created_by = (select auth.uid()) and public.is_workspace_member(workspace_id)) with check (created_by = (select auth.uid()) and public.is_workspace_member(workspace_id));

create policy invitations_select_member on public.invitations for select to authenticated using (public.is_workspace_member(workspace_id));
create policy invitations_insert_member on public.invitations for insert to authenticated with check (invited_by = (select auth.uid()) and public.is_workspace_member(workspace_id));
-- There is intentionally no client UPDATE policy. Status transitions require a trusted server-side workflow.

create policy onboarding_select_member on public.onboarding_progress for select to authenticated using (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy onboarding_insert_self on public.onboarding_progress for insert to authenticated with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));
create policy onboarding_update_self on public.onboarding_progress for update to authenticated using (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id)) with check (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

-- Product events are intentionally read-only to clients. A trusted server-side endpoint
-- or controlled database function should write these after validating the action.
create policy product_events_select_self on public.product_events for select to authenticated using (user_id = (select auth.uid()) and public.is_workspace_member(workspace_id));

create or replace view public.workspace_activation
with (security_invoker = true)
as
select
  w.id as workspace_id,
  exists (select 1 from public.projects p where p.workspace_id = w.id) as has_project,
  exists (select 1 from public.invitations i where i.workspace_id = w.id and i.status = 'simulated') as has_teammate_invitation,
  exists (select 1 from public.projects p where p.workspace_id = w.id)
    and exists (select 1 from public.invitations i where i.workspace_id = w.id and i.status = 'simulated') as is_activated
from public.workspaces w
where public.is_workspace_member(w.id);

grant select on public.workspace_activation to authenticated;
