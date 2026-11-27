-- Run only in flowdesk-onboarding-test as an authenticated database session.
-- The transaction rolls back all temporary records.

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'fc0279de-9d4e-49d1-8d82-1459cebcd12e', true);

create temporary table flowdesk_atomic_results (
  test_name text not null,
  result text not null,
  details text not null
) on commit drop;

do $$
declare
  first_workspace public.workspaces;
  repeated_workspace public.workspaces;
  owner_count integer;
begin
  select * into first_workspace from public.create_workspace('Atomic test workspace');
  if first_workspace.id is null then raise exception 'first creation returned no workspace'; end if;
  select count(*) into owner_count from public.workspace_memberships
   where workspace_id = first_workspace.id
     and user_id = 'fc0279de-9d4e-49d1-8d82-1459cebcd12e'::uuid
     and membership_role = 'owner';
  if owner_count <> 1 then raise exception 'owner membership was not created exactly once'; end if;
  select * into repeated_workspace from public.create_workspace('Atomic test workspace');
  if repeated_workspace.id <> first_workspace.id then raise exception 'repeated call returned a different workspace'; end if;
  insert into flowdesk_atomic_results values
    ('First creation and owner membership', 'PASS', 'Workspace and exactly one owner membership were created');
  insert into flowdesk_atomic_results values
    ('Repeated initialization reuse', 'PASS', 'The same workspace ID was returned without another creation');
exception when others then
  insert into flowdesk_atomic_results values ('Initialization checks', 'FAIL', sqlerrm);
end;
$$;

select test_name, result, details from flowdesk_atomic_results order by test_name;
rollback;

-- Separate-session concurrency check:
-- Open two authenticated SQL Editor sessions and run this in both at nearly
-- the same time:
--   select public.create_workspace('Concurrent test workspace');
-- Both calls must return the same workspace ID. Verify the count afterward.
-- One SQL Editor transaction cannot prove cross-session concurrency.
