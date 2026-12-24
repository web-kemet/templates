const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { marketTaxGuidance: guide } = req(
  "./.medusa/server/src/lib/market-tax-guidance.js",
);
const root = () => ({
  id: "txreg_one",
  country_code: "tr",
  provider_id: "tp_system",
  tax_rates: [
    {
      name: "Saved",
      code: "SAVED",
      rate: 8,
      is_default: true,
      is_combinable: false,
      rules: [],
    },
  ],
});
test("reference suggestions are explicit, unknown countries stay blank, and saved zero wins", () => {
  for (const [country, rate] of [
    ["tr", 20],
    ["sa", 15],
    ["ae", 5],
  ]) {
    const g = guide(country, []);
    assert.equal(g.origin, "reference");
    assert.equal(g.rate, rate);
    assert.match(g.authority_url, /^https:/);
  }
  assert.equal(guide("us", []).rate, null);
  assert.equal(guide("us", []).origin, "missing");
  const r = root();
  r.tax_rates[0].rate = 0;
  const saved = guide("tr", [r]);
  assert.equal(saved.origin, "saved");
  assert.equal(saved.rate, 0);
  assert.equal(saved.name, "Saved");
});
test("advanced providers, child regions, ambiguous roots, invalid rates and custom rules cannot be edited by the guide", () => {
  const provider = root();
  provider.provider_id = "external";
  const custom = root();
  custom.tax_rates[0].rules = [{ id: "txrule_one" }];
  const extra = root();
  extra.tax_rates.push({ ...extra.tax_rates[0] });
  const negative = root();
  negative.tax_rates[0].rate = -1;
  const excessive = root();
  excessive.tax_rates[0].rate = 101;
  const absent = root();
  absent.tax_rates[0].rate = null;
  for (const regions of [
    [provider],
    [custom],
    [extra],
    [absent],
    [negative],
    [excessive],
    [root(), { ...root(), id: "txreg_two" }],
    [
      root(),
      {
        ...root(),
        id: "txreg_child",
        parent_id: "txreg_one",
        province_code: "34",
      },
    ],
  ]) {
    assert.equal(guide("tr", regions).editable, false);
    assert.equal(guide("tr", regions).origin, "advanced");
  }
  assert.equal(guide("tr", [{ ...root(), country_code: "sa" }]).editable, true);
});
