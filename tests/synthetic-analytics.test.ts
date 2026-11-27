import assert from "node:assert/strict";
import test from "node:test";
import { calculateSyntheticAnalytics, getSyntheticCohort } from "../src/lib/synthetic-analytics.ts";

test("calculates funnel rates from unique users", () => {
  const result = calculateSyntheticAnalytics([
    { userId: "u1", organizationId: "o1", role: "owner", acquisitionChannel: "direct", plan: "Starter", industry: "EdTech", events: { signed_up: "2026-01-01", create_workspace: "2026-01-02", complete_first_task: "2026-01-03" } },
    { userId: "u1", organizationId: "o1", role: "owner", acquisitionChannel: "direct", plan: "Starter", industry: "EdTech", events: { signed_up: "2026-01-01", create_workspace: "2026-01-02", complete_first_task: "2026-01-03" } },
    { userId: "u2", organizationId: "o2", role: "member", acquisitionChannel: "paid", plan: "Free", industry: "SaaS", events: { signed_up: "bad-date" } },
  ]);
  assert.equal(result.users, 2); assert.equal(result.funnel[2].users, 0); assert.equal(result.funnel[4].rate, 100); assert.equal(result.timeToFirstTaskHours.count, 1);
});

test("handles empty cohorts and invalid or reversed timestamps safely", () => {
  const result = calculateSyntheticAnalytics([{ userId: "u1", organizationId: "o1", role: "member", acquisitionChannel: "direct", plan: "Free", industry: "SaaS", events: { signed_up: "2026-01-02", complete_first_task: "2026-01-01" } }]);
  assert.equal(result.timeToFirstTaskHours.count, 0); assert.equal(result.cohorts[0].firstTaskRate, 100); assert.equal(result.cohorts[0].funnel.length, 0);
  assert.equal(calculateSyntheticAnalytics([]).timeToFirstTaskHours.average, null);
});

test("synthetic analytics does not define authenticated activation", () => {
  const result = calculateSyntheticAnalytics([]);
  assert.ok(result.limitations.some((item) => item.includes("authenticated workspace activation")));
});

test("cohort selection changes the computed funnel, not just its label", () => {
  const all = getSyntheticCohort("all"); const paid = getSyntheticCohort("paid");
  assert.ok(all && paid); assert.notEqual(all.funnel[2].users, paid.funnel[2].users); assert.equal(paid.funnel[2].users, 230);
});
