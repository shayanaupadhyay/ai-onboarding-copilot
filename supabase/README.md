# FlowDesk Supabase Phase 3A

This folder contains a local database design for the fictional FlowDesk onboarding application. Nothing here has been applied to the hosted Supabase project.

## Files

- `migrations/20261126_000001_initial_flowdesk_schema.sql` creates the schema, indexes, triggers, RLS policies, and an activation view.
- `migrations/20261126_000003_atomic_workspace_initialization.sql` makes `create_workspace(name)` safe to call concurrently during initial setup.
- `seed.sql` requires an explicitly selected existing Supabase Auth user ID passed as a psql variable. It never chooses the oldest user and never stores the ID in Git.
- `verify.sql` contains read-only checks and role-based test instructions that require a real database.

## Tables and relationships

- `profiles`: one profile per authenticated `auth.users` record.
- `workspaces`: a FlowDesk workspace created by an authenticated user.
- `workspace_memberships`: the minimum membership table needed to enforce workspace-scoped access safely.
- `projects`: projects owned by a workspace and created by an authenticated user.
- `invitations`: simulated teammate invitations, unique per workspace and email. Client users can create only `simulated` invitations; status transitions are reserved for trusted server-side workflows.
- `onboarding_progress`: one row per user, workspace, and step ID from 1 through 5. `completion_source` distinguishes a checklist action from a real product action.
- `product_events`: append-oriented product events with JSONB metadata and optional dedupe keys for repeatable imports.

`profiles.role` is a global product-level label such as `team_member` or `workspace_admin`; it is not used to grant access to any workspace. `workspace_memberships.membership_role` is the workspace-specific permission (`owner` or `member`) used by RLS and the membership functions. A global profile role can never grant workspace access by itself.

All IDs are UUIDs. Records use UTC `timestamptz` values. Projects and invitations have workspace-level uniqueness rules to prevent duplicate demo records.

## Authentication assumptions

Supabase Auth is the source of authenticated identity. A fictional display name such as Alex Rivera is ordinary profile data; it is not authentication. The seed never invents or automatically selects an Auth user ID. The operator must provide an existing `auth.users` UUID explicitly.

The application should later obtain the current user from Supabase Auth and never send a hardcoded browser user ID to the database.

## Future Next.js integration contract

The frontend should call `create_workspace(name)` for workspace creation and `add_workspace_member(workspace_id, user_id)` for owner-authorized membership changes. It should not directly insert into `workspaces` or `workspace_memberships`, and it must use the authenticated Supabase session rather than a hardcoded demo user ID.

## RLS model

RLS is enabled on every application table. Access is granted only to the `authenticated` role. Workspace membership is checked through the small `is_workspace_member` security-definer function with a fixed `search_path`, avoiding recursive policies.

- Users can read and update their own profile display name, but a trigger prevents client-side role changes.
- Members can read their workspace, projects, invitations, memberships, progress, and their own events.
- Clients cannot insert workspaces or memberships directly. `create_workspace(name)` atomically initializes a workspace and its owner membership. The Phase 3D.4 migration serializes initialization per authenticated user and reuses an existing owner workspace. `add_workspace_member(workspace_id, user_id)` can only be called by an existing owner, validates the target Auth user, and prevents duplicate memberships.
- Project and invitation writes require the authenticated user to be the creator/inviter and a workspace member.
- Product events have no client insert/update/delete policies. A future trusted server-side endpoint should record them after validating the real action.

The three `SECURITY DEFINER` functions are deliberately narrow: `is_workspace_member` is executable only by `authenticated` and only checks membership; `create_workspace` is executable only by `authenticated` and creates the caller's workspace plus owner row atomically; `add_workspace_member` is executable only by `authenticated`, checks the caller is an owner, validates the target Auth user, and uses the composite primary key to avoid duplicates. All three use a fixed `search_path`.

## Activation

`workspace_activation.is_activated` is true only when the same visible workspace has at least one project and at least one recorded invitation with status `simulated`. This records a simulated product action; it does not claim that a real email was sent. Checklist progress and status changes are not used as proof in this MVP. The view uses `security_invoker` and an explicit membership filter.

## Atomic workspace initialization

`create_workspace(name)` is intended for first-time initialization. It validates `auth.uid()`, takes a transaction-scoped advisory lock derived from that user ID, then looks for an existing workspace where the user is both the recorded creator and an `owner` member. If one exists, it returns that workspace. Otherwise, it inserts the workspace and owner membership in one transaction. This prevents duplicate initial workspaces across tabs, devices, and simultaneous sessions without introducing a blanket rule that prevents future multiple workspaces.

If duplicate records already exist, this migration does not delete, merge, rename, or reassign them. It returns the oldest authorized owner workspace and leaves cleanup as a separate reviewed operation. `verify_atomic_workspace_initialization.sql` includes repeatability checks; its true concurrent test requires two separate authenticated database sessions.

## Safe migration procedure

1. Review the migration and seed files locally.
2. Create or verify a non-production Supabase Auth test user and record its UUID outside Git.
3. Run `psql "$DATABASE_URL" -v demo_user_id="<UUID>" -f supabase/seed.sql` only after the migration exists.
4. Run `psql "$DATABASE_URL" -v owner_user_id="<OWNER_UUID>" -v member_user_id="<MEMBER_UUID>" -v nonmember_user_id="<NONMEMBER_UUID>" -v nonexistent_user_id="<VALID_UNUSED_UUID>" -f supabase/verify.sql`. The membership tests run inside a transaction and roll back; they cover anonymous execution, workspace creation, adding a new member, repeating the same add, non-owner rejection, and nonexistent-user rejection.
5. Run the migration against a disposable Supabase branch or development project first.
6. Apply to the hosted `flowdesk-onboarding` project only after explicit approval.

Do not place database passwords or service-role keys in the repository or browser code. Do not use the service-role key for normal client requests.
