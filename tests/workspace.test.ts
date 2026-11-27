import test from "node:test";
import assert from "node:assert/strict";
import { getWorkspaceErrorMessage, selectAuthorizedWorkspace, shouldCreateWorkspace } from "../src/lib/workspace.ts";

const workspace = { id: "workspace-1", name: "FlowDesk workspace", created_by: "user-1" };

test("workspace initialization creates only when no authorized workspace is visible", () => {
  assert.equal(shouldCreateWorkspace([]), true);
  assert.equal(shouldCreateWorkspace([workspace]), false);
});

test("refresh initialization reuses the visible workspace", () => {
  const selected = selectAuthorizedWorkspace([workspace], [{ workspace_id: "workspace-1", user_id: "user-1", membership_role: "owner" }], "user-1");
  assert.deepEqual(selected, { ...workspace, membershipRole: "owner" });
});

test("unauthorized workspace rows are not selected", () => {
  const selected = selectAuthorizedWorkspace([workspace], [], "user-2");
  assert.equal(selected?.membershipRole, null);
});

test("workspace errors preserve a useful safe message", () => {
  assert.equal(getWorkspaceErrorMessage(new Error("workspace request failed")), "workspace request failed");
  assert.match(getWorkspaceErrorMessage(null), /could not load/i);
});
