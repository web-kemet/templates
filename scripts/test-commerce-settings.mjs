import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:9000";
const { token } = await (
  await fetch(base + "/auth/user/emailpass", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(
      JSON.parse(readFileSync(".local/accounts.json")).admin,
    ),
  })
).json();
async function request(path, body, method) {
  return fetch(base + "/admin" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function current() {
  const r = await request("/commerce-settings");
  assert.equal(r.status, 200);
  return r.json();
}
async function write(body, expected = 200) {
  const r = await request("/commerce-settings", {
    _revision: (await current()).revision,
    confirm: true,
    ...body,
  });
  const d = await r.json();
  assert.equal(r.status, expected, JSON.stringify(d));
  return d;
}
const initial = await current();
const name = "Commerce fixture " + randomUUID();
let market, taxRegion;
const country = initial.countries.find(
  (c) =>
    !c.region_id && !initial.tax_regions.some((r) => r.country_code === c.code),
);
assert.ok(country);
const currency = "eur";
try {
  assert.equal((await fetch(base + "/admin/commerce-settings")).status, 401);
  await write(
    { operation: "market", region_id: initial.regions[0].id, confirm: false },
    400,
  );
  await write(
    {
      operation: "market",
      region_id: initial.regions[0].id,
      _revision: "stale",
    },
    409,
  );
  await write({ operation: "market", region_id: "reg_missing" }, 400);
  const create = {
    operation: "create_market",
    name,
    currency_code: currency,
    countries: country.code,
    automatic_taxes: true,
    is_tax_inclusive: false,
  };
  await write({ ...create, currency_code: "xyz" }, 400);
  await write(
    {
      ...create,
      countries: initial.regions.find((r) => r.countries.length).countries[0]
        .iso_2,
    },
    400,
  );
  let d = await write(create);
  market = d.regions.find((r) => r.name === name);
  assert.ok(market);
  assert.equal(market.is_tax_inclusive, false);
  d = await write({ operation: "market", region_id: market.id });
  assert.equal(d.default_currency, currency);
  assert.equal(d.effective.region_id, market.id);
  assert.ok(
    initial.supported_currencies.every((c) =>
      d.supported_currencies.some((v) => v.currency_code === c.currency_code),
    ),
  );
  const tax = {
    operation: "country_tax",
    country_code: country.code,
    rate: 15,
    name: "Test VAT",
    code: "FIXTURE-VAT",
    tax_confirm: true,
  };
  await write({ ...tax, tax_confirm: false }, 400);
  await write({ ...tax, rate: 101 }, 400);
  d = await write(tax);
  taxRegion = d.tax_regions.find((r) => r.country_code === country.code);
  assert.ok(taxRegion);
  assert.equal(taxRegion.tax_rates[0].rate, 15);
  assert.equal(taxRegion.tax_rates[0].is_default, true);
  d = await write({ ...tax, rate: 0 });
  assert.equal(
    d.tax_regions.find((r) => r.id === taxRegion.id).tax_rates[0].rate,
    0,
  );
  d = await write({
    operation: "tax_mode",
    region_id: market.id,
    automatic_taxes: false,
    is_tax_inclusive: true,
  });
  assert.equal(
    d.regions.find((r) => r.id === market.id).is_tax_inclusive,
    true,
  );
  assert.equal(
    d.regions.find((r) => r.id === market.id).automatic_taxes,
    false,
  );
  // Advanced tax rules remain untouched by this editor.
  const rate = taxRegion.tax_rates[0];
  assert.equal(
    (
      await request(`/tax-rates/${rate.id}`, {
        rules: [{ reference: "product", reference_id: "prod_test_readonly" }],
      })
    ).status,
    200,
  );
  await write(tax, 400);
  const final = await current();
  assert.deepEqual(
    final.tax_regions.filter((r) => r.id !== taxRegion.id),
    initial.tax_regions,
  );
  console.log(
    "Commerce settings: auth, confirmation, stale protection, safe market creation, no country reassignment, default currency/region, preserved currencies, explicit 15%/0% tax, tax inclusion and advanced-tax guards passed.",
  );
} finally {
  const restore = await request(`/stores/${initial.store_id}`, {
    default_region_id: initial.default_region_id,
    supported_currencies: initial.supported_currencies,
  });
  assert.equal(restore.status, 200);
  if (taxRegion)
    assert.equal(
      (await request(`/tax-regions/${taxRegion.id}`, undefined, "DELETE"))
        .status,
      200,
    );
  if (market)
    assert.equal(
      (await request(`/regions/${market.id}`, undefined, "DELETE")).status,
      200,
    );
  const restored = await current();
  assert.deepEqual(restored.effective, initial.effective);
  assert.deepEqual(restored.tax_regions, initial.tax_regions);
}
