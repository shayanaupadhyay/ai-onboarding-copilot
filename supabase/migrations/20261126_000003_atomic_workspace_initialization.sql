-- FlowDesk: serialize initial workspace initialization per authenticated user.
-- This is idempotent for initialization; it does not delete or merge existing records.

create or replace function public.create_workspace(workspace_name text)
returns public.workspaces
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_user_id uuid := (select auth.uid());
  existing_workspace public.workspaces;
  created_workspace public.workspaces;
begin
  if current_user_id is null then
    raise exception 'authentication is required';
  end if;
  if workspace_name is null or char_length(trim(workspace_name)) not between 1 and 120 then
    raise exception 'workspace name must be between 1 and 120 characters';
  end if;

  -- Serialize the check-and-create sequence across tabs, devices, and sessions.
  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text, 0));

  -- SECURITY DEFINER bypasses RLS internally, so authorization is explicit here.
  select w.* into existing_workspace
    from public.workspaces w
    join public.workspace_memberships wm on wm.workspace_id = w.id
   where w.created_by = current_user_id
     and wm.user_id = current_user_id
     and wm.membership_role = 'owner'
   order by w.created_at asc, w.id asc
   limit 1;

  if existing_workspace.id is not null then
    return existing_workspace;
  end if;

  insert into public.workspaces (name, created_by)
  values (trim(workspace_name), current_user_id)
  returning * into created_workspace;

  insert into public.workspace_memberships (workspace_id, user_id, membership_role)
  values (created_workspace.id, current_user_id, 'owner');
  return created_workspace;
end;
$$;

revoke execute on function public.create_workspace(text) from public;
revoke execute on function public.create_workspace(text) from anon;
grant execute on function public.create_workspace(text) to authenticated;
