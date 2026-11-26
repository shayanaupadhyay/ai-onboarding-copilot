import assert from "node:assert/strict";
import { test } from "node:test";
import { getActivationLabel, getMockCopilotResponse, getNextRecommendation, isActivated } from "../src/lib/onboarding.ts";

test("recommendation returns the first incomplete onboarding step", () => {
  const recommendation = getNextRecommendation([1, 2]);
  assert.equal(recommendation.stepId, 3);
  assert.equal(recommendation.title, "Invite a team member");
});

test("recommendation changes when onboarding state changes", () => {
  assert.equal(getNextRecommendation([1]).title, "Complete your profile");
  assert.equal(getNextRecommendation([1, 2, 3, 4]).title, "Complete onboarding");
  assert.equal(getNextRecommendation([1, 2, 3, 4, 5]).stepId, null);
});

test("activation requires both a first project and an invited teammate", () => {
  assert.equal(isActivated({ firstProjectCreated: true, teammateInvited: false }), false);
  assert.equal(getActivationLabel({ firstProjectCreated: false, teammateInvited: true }), "Not activated yet");
  assert.equal(isActivated({ firstProjectCreated: true, teammateInvited: true }), true);
  assert.equal(getActivationLabel({ firstProjectCreated: true, teammateInvited: true }), "Activated");
});

test("custom wording gets a supported deterministic response", () => {
  const recommendation = getNextRecommendation([1]);
  const response = getMockCopilotResponse("Could you show me how to add a colleague?", [1], recommendation);
  assert.equal(response.supported, true);
  assert.match(response.answer, /Invite/);
});

test("unsupported questions receive an explicit demo-mode fallback", () => {
  const response = getMockCopilotResponse("Can you write my quarterly financial report?", [], getNextRecommendation([]));
  assert.equal(response.supported, false);
  assert.match(response.answer, /synthetic demo mode/i);
});
