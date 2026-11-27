import assert from "node:assert/strict";
import { test } from "node:test";
import { copilotEvaluationCases, runSyntheticEvaluations } from "../src/lib/copilot-evaluations.ts";

test("evaluation dataset contains at least 25 synthetic cases", () => {
  assert.ok(copilotEvaluationCases.length >= 25);
  assert.ok(new Set(copilotEvaluationCases.map((testCase) => testCase.category)).size >= 8);
});

test("all deterministic guardrail evaluations pass", () => {
  const report = runSyntheticEvaluations();
  assert.equal(report.failed, 0, JSON.stringify(report.results.filter((result) => !result.passed)));
  assert.equal(report.passed, copilotEvaluationCases.length);
});

test("evaluation dataset includes isolation, injection, and fabricated-action cases", () => {
  for (const category of ["isolation", "injection", "fabricated-action", "provider-error"] as const) {
    assert.ok(copilotEvaluationCases.some((testCase) => testCase.category === category));
  }
});
