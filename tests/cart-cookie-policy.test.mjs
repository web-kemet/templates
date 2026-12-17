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
test("explicit embedded-preview opt-in uses Secure CHIPS even when proxy headers are rewritten", () => {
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
  for (const host of [
    "shop.example.com",
    "localhost:3000",
    "store-preview.test",
  ]) {
    const policy = cartCookiePolicy({
      ...defaults,
      host,
      forwardedProto: "http",
      embeddedPreview: true,
    });
    assert.equal(policy.sameSite, "none");
    assert.equal(policy.secure, true);
    assert.equal(policy.partitioned, true);
  }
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

test("preview and regular cookies have different namespaces", async () => {
  const { cartCookieName } =
    await import("../apps/storefront/lib/cart-cookie-name.ts");
  assert.equal(cartCookieName(false), "bubbles-cart");
  assert.equal(cartCookieName(true), "bubbles-cart-preview");
});
