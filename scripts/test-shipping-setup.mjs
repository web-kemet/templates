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
  const r = await request("/shipping-setup");
  assert.equal(r.status, 200);
  return r.json();
}
async function write(body, expected = 200) {
  const r = await request("/shipping-setup", {
    _revision: (await current()).revision,
    confirm: true,
    ...body,
  });
  const d = await r.json();
  assert.equal(r.status, expected, JSON.stringify(d));
  return d;
}
const initial = await current();
const suffix = randomUUID();
const profileName = "Test profile " + suffix,
  setName = "Test set " + suffix,
  zoneName = "Test zone " + suffix,
  rateName = "Test rate " + suffix;
let profile, set, option, testLocation, extraChannel;
try {
  assert.equal((await fetch(base + "/admin/shipping-setup")).status, 401);
  await write({ operation: "profile", name: profileName, confirm: false }, 400);
  await write(
    { operation: "profile", name: profileName, _revision: "stale" },
    409,
  );
  const lr = await request("/stock-locations", { name: "Link test " + suffix });
  assert.equal(lr.status, 200);
  testLocation = (await lr.json()).stock_location;
  const cr = await request("/sales-channels", { name: "Link test " + suffix });
  assert.equal(cr.status, 200);
  extraChannel = (await cr.json()).sales_channel;
  assert.equal(
    (
      await request(`/stock-locations/${testLocation.id}/sales-channels`, {
        add: [extraChannel.id],
      })
    ).status,
    200,
  );
  const linked = await write({
    operation: "link_location",
    location_id: testLocation.id,
  });
  const linkedLocation = linked.locations.find((l) => l.id === testLocation.id);
  assert.ok(
    linkedLocation.sales_channels.some((c) => c.id === initial.channel_id),
  );
  assert.ok(
    linkedLocation.sales_channels.some((c) => c.id === extraChannel.id),
  );
  assert.ok(
    linkedLocation.fulfillment_providers.some((p) => p.id === "manual_manual"),
  );
  let d = await write({ operation: "profile", name: profileName });
  profile = d.profiles.find((p) => p.name === profileName);
  assert.ok(profile);
  await write({ operation: "profile", name: profileName }, 400);
  const location = d.locations.find(
    (l) =>
      l.sales_channels.some((c) => c.id === d.channel_id) &&
      l.fulfillment_providers.some((p) => p.id === "manual_manual"),
  );
  assert.ok(location);
  d = await write({
    operation: "set",
    name: setName,
    location_id: location.id,
  });
  set = d.locations
    .flatMap((l) => l.fulfillment_sets)
    .find((s) => s.name === setName);
  assert.ok(set);
  await write(
    {
      operation: "zone",
      name: zoneName,
      set_id: set.id,
      countries: "not-country",
    },
    400,
  );
  d = await write({
    operation: "zone",
    name: zoneName,
    set_id: set.id,
    countries: "sa",
  });
  const zone = d.locations
    .flatMap((l) => l.fulfillment_sets)
    .flatMap((s) => s.service_zones)
    .find((z) => z.name === zoneName);
  assert.ok(zone);
  const rate = {
    operation: "rate",
    name: rateName,
    zone_id: zone.id,
    profile_id: profile.id,
    prices: [{ currency_code: "sar", amount: 12.5 }],
  };
  await write({ ...rate, prices: [{ currency_code: "sar", amount: -1 }] }, 400);
  await write({ ...rate, prices: [{ currency_code: "xyz", amount: 10 }] }, 400);
  await write(
    { ...rate, prices: [{ currency_code: "sar", amount: 0.001 }] },
    400,
  );
  d = await write(rate);
  option = d.options.find((o) => o.name === rateName);
  assert.ok(option?.editable);
  assert.equal(option.prices[0].amount, 12.5);
  d = await write({
    operation: "update_rate",
    option_id: option.id,
    name: rateName,
    enabled: false,
    prices: [{ currency_code: "sar", amount: 8 }],
  });
  let updated = d.options.find((o) => o.id === option.id);
  assert.equal(updated.prices.length, 1);
  assert.equal(updated.prices[0].amount, 8);
  assert.equal(
    updated.rules.find((r) => r.attribute === "enabled_in_store").value,
    "false",
  );
  assert.equal(updated.rules.length, 2);
  d = await write({
    operation: "update_rate",
    option_id: option.id,
    name: rateName,
    enabled: true,
    prices: [{ currency_code: "sar", amount: 0 }],
  });
  updated = d.options.find((o) => o.id === option.id);
  assert.equal(
    updated.rules.find((r) => r.attribute === "enabled_in_store").value,
    "true",
  );
  assert.equal(updated.prices[0].amount, 0);
  // Native advanced conditions must not be erased by the simplified editor.
  const advanced = await request(`/shipping-options/${option.id}`, {
    rules: [
      { attribute: "enabled_in_store", operator: "eq", value: "true" },
      { attribute: "is_return", operator: "eq", value: "false" },
      { attribute: "customer_group", operator: "eq", value: "vip" },
    ],
  });
  assert.equal(advanced.status, 200);
  await write(
    {
      operation: "update_rate",
      option_id: option.id,
      name: rateName,
      enabled: true,
      prices: [{ currency_code: "sar", amount: 2 }],
    },
    400,
  );
  const final = await current();
  assert.deepEqual(
    final.options.filter((o) => o.id !== option.id),
    initial.options,
  );
  console.log(
    "Shipping setup: auth, confirmation, stale revision, profile/set/zone/rate creation, amount validation, edit/disable/free rate, advanced-option protection and unchanged existing rates passed.",
  );
} finally {
  if (testLocation)
    assert.equal(
      (
        await request(
          `/stock-locations/${testLocation.id}`,
          undefined,
          "DELETE",
        )
      ).status,
      200,
    );
  if (extraChannel)
    assert.equal(
      (await request(`/sales-channels/${extraChannel.id}`, undefined, "DELETE"))
        .status,
      200,
    );
  if (option)
    assert.equal(
      (await request(`/shipping-options/${option.id}`, undefined, "DELETE"))
        .status,
      200,
    );
  if (set)
    assert.equal(
      (await request(`/fulfillment-sets/${set.id}`, undefined, "DELETE"))
        .status,
      200,
    );
  if (profile)
    assert.equal(
      (await request(`/shipping-profiles/${profile.id}`, undefined, "DELETE"))
        .status,
      200,
    );
}
