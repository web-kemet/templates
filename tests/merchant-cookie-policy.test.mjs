import test from "node:test";
import assert from "node:assert/strict";
import { merchantCookiePolicy } from "../apps/dashboard/lib/merchant-cookie-policy.ts";
const base = {
  host: "3001-example.e2b.app",
  forwardedHost: "",
  forwardedProto: "https",
  embeddedPreview: true,
  forceSecure: false,
};
test("embedded HTTPS preview survives missing or rewritten proxy scheme", () => {
  for (const forwardedProto of ["https", "", "http", "https, http"]) {
    const p = merchantCookiePolicy({ ...base, forwardedProto });
    assert.equal(p.secure, true);
    assert.equal(p.sameSite, "none");
    assert.equal(p.partitioned, true);
    assert.equal(p.httpOnly, true);
  }
});
test("local HTTP and standard deployment retain strict default", () => {
  const local = merchantCookiePolicy({
    ...base,
    host: "localhost:3001",
    forwardedProto: "",
  });
  assert.equal(local.secure, false);
  assert.equal(local.sameSite, "lax");
  assert.equal(local.partitioned, false);
  const production = merchantCookiePolicy({
    ...base,
    host: "merchant.example.com",
    embeddedPreview: false,
  });
  assert.equal(production.secure, true);
  assert.equal(production.sameSite, "lax");
});
