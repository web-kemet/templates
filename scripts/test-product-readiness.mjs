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
const created = await request("/products", {
  title: "Readiness test",
  handle: "readiness-" + randomUUID(),
  status: "draft",
  options: [{ title: "Size", values: ["One"] }],
  variants: [
    {
      title: "One",
      manage_inventory: false,
      options: { Size: "One" },
      prices: [{ currency_code: "sar", amount: 10 }],
    },
  ],
});
assert.equal(created.status, 200);
const { product } = await created.json();
const path = `/products/${product.id}/commerce-setup`;
try {
  assert.equal((await fetch(base + "/admin" + path)).status, 401);
  let r = await request(path);
  assert.equal(r.status, 200);
  const initial = await r.json();
  assert.equal(initial.setup_ready, false);
  assert.equal(initial.checks.find((c) => c.code === "published").pass, false);
  assert.ok(initial.profiles.length);
  const profile_id = initial.profiles[0].id;
  assert.equal(
    (
      await request(path, {
        profile_id,
        _revision: initial.revision,
        confirm: false,
      })
    ).status,
    400,
  );
  assert.equal(
    (await request(path, { profile_id, _revision: "stale", confirm: true }))
      .status,
    409,
  );
  assert.equal(
    (
      await request(path, {
        profile_id: "sp_missing",
        _revision: initial.revision,
        confirm: true,
      })
    ).status,
    400,
  );
  r = await request(path, {
    profile_id,
    _revision: initial.revision,
    confirm: true,
  });
  assert.equal(r.status, 200);
  const assigned = await r.json();
  assert.equal(assigned.profile_id, profile_id);
  assert.equal(
    assigned.checks.find((c) => c.code === "shipping_profile").pass,
    true,
  );
  const current = await (await request(`/products/${product.id}`)).json();
  assert.equal(current.product.status, "draft");
  console.log(
    "Product readiness: authentication, advisory checks, confirmation, stale protection, profile validation/assignment, preserved draft passed.",
  );
} finally {
  assert.equal(
    (await request(`/products/${product.id}`, undefined, "DELETE")).status,
    200,
  );
}
