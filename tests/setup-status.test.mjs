import test from "node:test";
import assert from "node:assert/strict";
import {
  setupStatus,
  setupStepIds,
} from "../apps/dashboard/lib/setup-status.ts";
const payload = (states) => ({
  steps: setupStepIds.map((id, i) => ({ id, state: states[i] })),
  deployment_accepted: true,
});
const unknown = Object.fromEntries(
  setupStepIds.map((id) => [id, "unavailable"]),
);
test("all configuration combinations preserve unavailable versus missing and never consume deployment approval", () => {
  const options = ["configured", "needs_setup", "unavailable"];
  for (const a of options)
    for (const b of options)
      for (const c of options)
        for (const d of options) {
          const values = [a, b, c, d];
          assert.deepEqual(
            setupStatus(payload(values)),
            Object.fromEntries(setupStepIds.map((id, i) => [id, values[i]])),
          );
        }
});
test("malformed/partial/duplicate/unrecognized status evidence fails closed", () => {
  const valid = payload(Array(4).fill("configured"));
  for (const raw of [
    null,
    undefined,
    {},
    [],
    { steps: null },
    { steps: valid.steps.slice(0, 3) },
    { steps: [...valid.steps, valid.steps[0]] },
    { steps: [valid.steps[0], valid.steps[0], valid.steps[2], valid.steps[3]] },
    {
      steps: valid.steps.map((s, i) =>
        i === 0 ? { ...s, state: "ready" } : s,
      ),
    },
    {
      steps: valid.steps.map((s, i) => (i === 0 ? { ...s, id: "unknown" } : s)),
    },
    { steps: [null, ...valid.steps.slice(1)] },
  ])
    assert.deepEqual(setupStatus(raw), unknown);
});
