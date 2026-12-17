import { test } from "node:test";
import assert from "node:assert/strict";
import { cartCookiePolicy } from "../apps/storefront/lib/cart-cookie-policy.ts";
const defaults = {
  host: "shop.example.com",
  forwardedHost: "",
  forwardedProto: "https",
  embeddedPreview: false,
  forceSecure: false,
};
test("normal storefront carts remain HttpOnly Secure Lax and host-only", () => {
  const policy = cartCookiePolicy(defaults);
  assert.equal(policy.httpOnly, true);
  assert.equal(policy.secure, true);
  assert.equal(policy.sameSite, "lax");
  assert.equal(policy.partitioned, false);
  assert.equal(policy.domain, undefined);
});
test("embedded preview opt-in requires a preview hostname and always uses Secure CHIPS", () => {
  for (const forwardedProto of ["", "http", "https"]) {
    const p = cartCookiePolicy({
      ...defaults,
      host: "3000-example.e2b.app",
      forwardedProto,
      embeddedPreview: true,
    });
    assert.equal(p.secure, true);
    assert.equal(p.sameSite, "none");
    assert.equal(p.partitioned, true);
  }
  for (const host of ["shop.example.com", "e2b.app.evil.com", "not-e2b.app"])
    assert.equal(
      cartCookiePolicy({ ...defaults, host, embeddedPreview: true }).sameSite,
      "lax",
    );
  assert.equal(
    cartCookiePolicy({ ...defaults, host: "3000-example.e2b.app" }).partitioned,
    false,
  );
});
test("forwarded preview host works behind proxy, local HTTP stays non-secure Lax", () => {
  assert.equal(
    cartCookiePolicy({
      ...defaults,
      forwardedHost: "3000-example.e2b.app:443",
      embeddedPreview: true,
    }).partitioned,
    true,
  );
  const p = cartCookiePolicy({
    ...defaults,
    host: "localhost:3000",
    forwardedProto: "http",
  });
  assert.equal(p.secure, false);
  assert.equal(p.sameSite, "lax");
});
