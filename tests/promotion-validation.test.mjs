import test from "node:test";
import assert from "node:assert/strict";
import {
  offerInput,
  simpleOffer,
} from "../apps/dashboard/lib/promotion-validation.ts";
function form(values) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
test("offer code/mode/percentage validation", () => {
  assert.deepEqual(
    offerInput(
      form({ code: " welcome_10 ", mode: "code", percentage: "12.50" }),
    ),
    { code: "WELCOME_10", is_automatic: false, value: 12.5 },
  );
  assert.equal(
    offerInput(form({ code: "AUTO20", mode: "automatic", percentage: "100" }))
      .is_automatic,
    true,
  );
  for (const percentage of ["0", "-1", "101", "1e2", "1.001", "", "NaN"])
    assert.throws(() =>
      offerInput(form({ code: "TEST10", mode: "code", percentage })),
    );
  for (const code of ["a", "bad code", "<script>", "A".repeat(41)])
    assert.throws(() =>
      offerInput(form({ code, mode: "code", percentage: "10" })),
    );
  assert.throws(() =>
    offerInput(form({ code: "VALID", mode: "bogus", percentage: "10" })),
  );
});
test("advanced settings must remain read only", () => {
  const p = {
    type: "standard",
    is_tax_inclusive: false,
    limit: null,
    campaign: null,
    rules: [],
    application_method: {
      type: "percentage",
      target_type: "order",
      allocation: "across",
      value: 10,
      buy_rules: [],
      target_rules: [],
    },
  };
  assert.equal(simpleOffer(p), true);
  for (const patch of [
    { type: "buyget" },
    { limit: 5 },
    { campaign: { id: "campaign" } },
    { is_tax_inclusive: true },
    { rules: [{}] },
  ])
    assert.equal(simpleOffer({ ...p, ...patch }), false);
  for (const patch of [
    { type: "fixed" },
    { target_type: "items" },
    { target_rules: [{}] },
    { buy_rules: [{}] },
    { currency_code: "sar" },
    { max_quantity: 1 },
  ])
    assert.equal(
      simpleOffer({
        ...p,
        application_method: { ...p.application_method, ...patch },
      }),
      false,
    );
});

test("UTC scheduling is explicit, calendar-valid and ordered; only managed windows editable", async () => {
  const { offerSchedule, simpleSchedule } =
    await import("../apps/dashboard/lib/promotion-validation.ts");
  assert.deepEqual(offerSchedule(form({})), { starts_at: null, ends_at: null });
  assert.deepEqual(
    offerSchedule(
      form({ starts_at: "2026-12-09T10:00", ends_at: "2026-12-10T10:00" }),
    ),
    {
      starts_at: "2026-12-09T10:00:00.000Z",
      ends_at: "2026-12-10T10:00:00.000Z",
    },
  );
  for (const input of [
    { starts_at: "2026-02-30T10:00" },
    { starts_at: "2026-12-09T10:00Z" },
    { starts_at: "2026-12-09T10:00", ends_at: "2026-12-09T09:59" },
    { starts_at: "2026-12-09T10:00", ends_at: "2026-12-09T10:00" },
  ])
    assert.throws(() => offerSchedule(form(input)));
  const campaign = {
    id: "procamp_A1",
    campaign_identifier: "offer-window-" + "a".repeat(32),
    starts_at: null,
    ends_at: null,
    budget: null,
  };
  assert.equal(simpleSchedule(campaign), true);
  assert.equal(simpleSchedule({ ...campaign, budget: { limit: 100 } }), false);
  assert.equal(
    simpleSchedule({ ...campaign, campaign_identifier: "external" }),
    false,
  );
});
