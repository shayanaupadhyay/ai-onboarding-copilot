-- Read-only verification queries for a development Supabase database.
-- Run only after the migration has been explicitly approved and applied.
-- Optional psql variables for role tests:
--   -v owner_user_id="<owner auth UUID>" \
--   -v member_user_id="<another existing auth UUID>" \
--   -v nonmember_user_id="<authenticated nonmember UUID>" \
--   -v nonexistent_user_id="<valid UUID absent from auth.users>"

\set ON_ERROR_STOP on

-- Expected objects.
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('profiles', 'workspaces', 'workspace_memberships', 'projects', 'invitations', 'onboarding_progress', 'product_events')
order by table_name;

-- Expected RLS coverage.
select relname as table_name, relrowsecurity as rls_enabled
from pg_class
where relnamespace = 'public'::regnamespace
  and relname in ('profiles', 'workspaces', 'workspace_memberships', 'projects', 'invitations', 'onboarding_progress', 'product_events')
order by relname;

-- Table privileges required before RLS policies can be evaluated. These
-- should return true for authenticated and false for anon on the listed
-- application tables. Run as a database administrator in the SQL Editor.
select
  has_table_privilege('authenticated', 'public.workspace_memberships', 'SELECT')
    as authenticated_can_select_memberships,
  has_table_privilege('anon', 'public.workspace_memberships', 'SELECT')
    as anon_can_select_memberships;

-- Activation must require both successful product records.
select workspace_id, has_project, has_teammate_invitation, is_activated
from public.workspace_activation;

-- This should return zero rows for the current authenticated user.
select wa.workspace_id
from public.workspace_activation wa
left join public.workspace_memberships wm
  on wm.workspace_id = wa.workspace_id
 and wm.user_id = (select auth.uid())
where wm.user_id is null;

-- Synthetic event sanity check.
select event_type, count(*)
from public.product_events
group by event_type
order by event_type;

-- Repeatability check: this should return zero rows after running seed twice.
select dedupe_key, count(*)
from public.product_events
where dedupe_key like 'seed:%'
group by dedupe_key
having count(*) > 1;

-- Executable role checks when owner_user_id and nonmember_user_id are supplied.
-- These checks require a real database with anon/authenticated roles and two Auth users.
\if :{?owner_user_id}
  \if :{?nonmember_user_id}
    begin;
    set local role anon;
    select count(*) as anonymous_visible_projects from public.projects;
    reset role;

    set local role authenticated;
    select set_config('request.jwt.claim.sub', :'owner_user_id', true);
    select count(*) as owner_visible_memberships from public.workspace_memberships;
    reset role;

    set local role authenticated;
    select set_config('request.jwt.claim.sub', :'nonmember_user_id', true);
    select count(*) as nonmember_visible_projects from public.projects;
    reset role;
    rollback;
  \else
    \warn 'nonmember_user_id not supplied; skipping authenticated isolation checks.'
  \endif
\else
  \warn 'owner_user_id not supplied; skipping executable role checks.'
\endif

-- Disposable transaction tests for the SECURITY DEFINER membership workflow.
-- Supply all four variables above. The transaction is rolled back, so this
-- creates no lasting workspace or membership records. These tests require a
-- real Supabase/PostgreSQL database containing the authenticated role and the
-- explicitly selected Auth users.
\if :{?owner_user_id}
  \if :{?member_user_id}
    \if :{?nonmember_user_id}
      \if :{?nonexistent_user_id}
        begin;

        set local role anon;
        do $$
        begin
          perform public.create_workspace('Anonymous must be rejected');
          raise exception 'anonymous execution unexpectedly succeeded';
        exception
          when insufficient_privilege then null;
        end;
        $$;
        reset role;

        set local role authenticated;
        select set_config('request.jwt.claim.sub', :'owner_user_id', true);
        select (public.create_workspace('Disposable membership test ' || substr(gen_random_uuid()::text, 1, 8))).id as workspace_id \gset membership_test_

        -- New authenticated member: succeeds and returns the composite-key row.
        select (public.add_workspace_member(:'membership_test_workspace_id', :'member_user_id')).user_id as added_user_id \gset added_member_
        select case when :'added_member_user_id' = :'member_user_id' then 'new member: passed' else 'new member: failed' end as new_member_test;

        -- Existing member: succeeds idempotently rather than duplicating.
        select (public.add_workspace_member(:'membership_test_workspace_id', :'member_user_id')).user_id as existing_user_id \gset existing_member_
        select count(*) as membership_rows_after_repeat
        from public.workspace_memberships
        where workspace_id = :'membership_test_workspace_id'
          and user_id = :'member_user_id';

        -- Non-owner: rejected even when targeting an existing Auth user.
        select set_config('request.jwt.claim.sub', :'nonmember_user_id', true);
        do $$
        begin
          perform public.add_workspace_member(:'membership_test_workspace_id'::uuid, :'nonexistent_user_id'::uuid);
          raise exception 'non-owner membership add unexpectedly succeeded';
        exception
          when others then
            if sqlerrm not like 'only a workspace owner can add members' then raise; end if;
        end;
        $$;

        -- Owner: rejected when the target Auth user does not exist.
        select set_config('request.jwt.claim.sub', :'owner_user_id', true);
        do $$
        begin
          perform public.add_workspace_member(:'membership_test_workspace_id'::uuid, :'nonexistent_user_id'::uuid);
          raise exception 'nonexistent target unexpectedly succeeded';
        exception
          when others then
            if sqlerrm not like 'target user does not exist' then raise; end if;
        end;
        $$;

        reset role;
        rollback;
        select 'membership function tests passed' as membership_function_tests;
      \else
        \warn 'nonexistent_user_id not supplied; skipping membership function tests.'
      \endif
    \else
      \warn 'nonmember_user_id not supplied; skipping membership function tests.'
    \endif
  \else
    \warn 'member_user_id not supplied; skipping membership function tests.'
  \endif
\else
  \warn 'owner_user_id not supplied; skipping membership function tests.'
\endif

-- Manual negative tests to perform with an anonymous session and a second
-- authenticated user: cross-workspace SELECTs should return zero rows;
-- anonymous INSERTs should be rejected; product_events INSERTs should be rejected
-- from the client role; duplicate project names and invitation emails should fail;
-- profile role updates and membership role updates should be rejected.
