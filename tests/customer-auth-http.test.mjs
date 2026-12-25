import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const ts = require("typescript");
function load(path, dependencies = {}, transport = fetch) {
  const module = { exports: {} };
  const compiled = ts.transpileModule(
    readFileSync(
      new URL("../apps/storefront/" + path, import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  new Function("require", "module", "exports", "fetch", compiled)(
    (id) => {
      if (id in dependencies) return dependencies[id];
      throw Error("Unexpected dependency " + id);
    },
    module,
    module.exports,
    transport,
  );
  return module.exports;
}
const http = load("lib/customer-auth-http.ts");
const ORIGIN = "https://store.example.test";
function fixture({
  token = "SYNTHETIC_SESSION",
  upstream = () =>
    Response.json({ email_verified: true, private: "NEVER_ECHO" }),
} = {}) {
  const calls = [],
    deleted = [];
  const route = load(
    "app/api/customer-auth/route.ts",
    {
      "../../../lib/customer-auth-http": http,
      "next/headers": {
        cookies: async () => ({
          get: () => (token ? { value: token } : undefined),
          delete: (name) => deleted.push(name),
        }),
      },
    },
    async (url, init) => {
      calls.push({ url, init });
      return upstream();
    },
  );
  return { ...route, calls, deleted };
}
function setup(t) {
  const env = {
    CUSTOMER_AUTH_EMAIL_ENABLED: "true",
    CUSTOMER_STOREFRONT_ORIGIN: ORIGIN,
    CUSTOMER_AUTH_BRIDGE_SECRET: "SYNTHETIC_BRIDGE_".repeat(3),
    MEDUSA_BACKEND_URL: "https://native.example.test",
    MEDUSA_PUBLISHABLE_KEY: "SYNTHETIC_PUBLIC_KEY",
  };
  const previous = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, env);
  t.after(() => {
    for (const [k, v] of Object.entries(previous))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  });
}
const request = (body, headers = {}) =>
  new Request(ORIGIN + "/api/customer-auth", {
    method: "POST",
    body:
      typeof body === "object" && !(body instanceof ReadableStream)
        ? JSON.stringify(body)
        : body,
    headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
    duplex: "half",
  });
const privacy = (response) => {
  for (const [k, v] of Object.entries(http.customerAuthHeaders))
    assert.equal(response.headers.get(k), v);
};
function tracked(chunks) {
  let reads = 0,
    cancels = 0;
  const body = new ReadableStream(
    {
      pull(c) {
        const next = chunks[reads++];
        if (next) c.enqueue(next);
        else c.close();
      },
      cancel() {
        cancels++;
      },
    },
    { highWaterMark: 0 },
  );
  return { body, stats: () => ({ reads, cancels }) };
}
test("customer recovery origin, exact media type and fields fail before native work", async (t) => {
  setup(t);
  const f = fixture();
  for (const [body, headers, status] of [
    [
      { operation: "reset-request", email: "a@b.test" },
      { origin: "http://store.example.test" },
      403,
    ],
    [
      { operation: "reset-request", email: "a@b.test" },
      { origin: "null" },
      403,
    ],
    [
      { operation: "reset-request", email: "a@b.test" },
      { "sec-fetch-site": "cross-site" },
      403,
    ],
    [
      { operation: "reset-request", email: "a@b.test" },
      { "content-type": "application/json-extra" },
      415,
    ],
    [
      {
        operation: "reset-request",
        email: "a@b.test",
        authorization: "NEVER_ECHO",
      },
      {},
      400,
    ],
    [
      { operation: "reset-request", email: "a@b.test", token: "NEVER_ECHO" },
      {},
      400,
    ],
    [
      {
        operation: "reset-confirm",
        token: "a b",
        password: "SYNTHETIC_PASSWORD",
      },
      {},
      400,
    ],
    [
      { operation: "reset-confirm", token: "token", password: "short" },
      {},
      400,
    ],
    [{ operation: "constructor" }, {}, 400],
    [{ operation: "verify-request", locale: ["en"] }, {}, 400],
    ["null", {}, 400],
    ["[]", {}, 400],
  ]) {
    const r = await f.POST(request(body, headers));
    assert.equal(r.status, status);
    privacy(r);
    assert.equal((await r.text()).includes("NEVER_ECHO"), false);
  }
  assert.equal(f.calls.length, 0);
});
test("customer auth input reads stop at real bytes and cancel malformed/oversized declared bodies", async (t) => {
  setup(t);
  for (const declared of [undefined, "1", "-1", "999999"]) {
    const source = tracked([
      Buffer.alloc(4000),
      Buffer.alloc(4000),
      Buffer.alloc(4000),
    ]);
    const f = fixture();
    const r = await f.POST(
      request(source.body, declared ? { "content-length": declared } : {}),
    );
    assert.equal(r.status, declared === "-1" ? 400 : 413);
    privacy(r);
    assert.deepEqual(source.stats(), {
      reads: ["-1", "999999"].includes(declared) ? 0 : 2,
      cancels: 1,
    });
    assert.equal(f.calls.length, 0);
  }
});
test("four customer recovery operations preserve native payloads, credential sources and reset-only cookie deletion", async (t) => {
  setup(t);
  const f = fixture();
  for (const [operation, payload, credential] of [
    ["reset-request", { email: "customer@example.test" }, undefined],
    [
      "reset-confirm",
      { token: "SYNTHETIC_RESET", password: "SYNTHETIC_PASSWORD" },
      "Bearer SYNTHETIC_RESET",
    ],
    ["verify-request", {}, "Bearer SYNTHETIC_SESSION"],
    ["verify-confirm", { token: "SYNTHETIC_VERIFY" }, undefined],
  ]) {
    const body = { operation, locale: "ar", ...payload };
    const r = await f.POST(request(body));
    assert.equal(r.status, operation.endsWith("request") ? 202 : 200);
    privacy(r);
    assert.deepEqual(await r.json(), { success: true });
    const call = f.calls.at(-1);
    assert.equal(
      call.url,
      "https://native.example.test/integrations/customer-auth",
    );
    assert.equal(call.init.headers.Authorization, credential);
    assert.equal(
      call.init.headers["x-customer-auth-bridge"],
      process.env.CUSTOMER_AUTH_BRIDGE_SECRET,
    );
    if (operation === "reset-confirm") delete body.token;
    assert.deepEqual(JSON.parse(call.init.body), body);
    assert.equal(call.init.redirect, "error");
    assert.equal(call.init.cache, "no-store");
  }
  assert.deepEqual(f.deleted, ["bubbles-customer"]);
  const anonymous = fixture({ token: null });
  assert.equal(
    (await anonymous.POST(request({ operation: "verify-request" }))).status,
    401,
  );
  assert.equal(anonymous.calls.length, 0);
});
test("customer status exposes only a bounded boolean; wrong MIME, oversize, missing cookie/key and upstream failures are opaque", async (t) => {
  setup(t);
  const good = fixture();
  const response = await good.GET();
  privacy(response);
  assert.deepEqual(await response.json(), { email_verified: true });
  assert.equal(
    good.calls[0].init.headers.authorization,
    "Bearer SYNTHETIC_SESSION",
  );
  for (const [options, expected] of [
    [{ token: null }, 401],
    [
      {
        upstream: () =>
          new Response("NEVER_ECHO", {
            headers: { "content-type": "text/html" },
          }),
      },
      503,
    ],
    [{ upstream: () => Response.json({ email_verified: "true" }) }, 503],
    [
      {
        upstream: () =>
          Response.json({ email_verified: true, private: "x".repeat(17000) }),
      },
      503,
    ],
  ]) {
    const f = fixture(options);
    const r = await f.GET();
    assert.equal(r.status, expected);
    privacy(r);
    assert.equal((await r.text()).includes("NEVER_ECHO"), false);
  }
  const source = tracked([Buffer.from("NEVER_ECHO")]);
  const bad = fixture({
    upstream: () => new Response(source.body, { status: 500 }),
  });
  const failed = await bad.POST(
    request({
      operation: "reset-confirm",
      token: "RESET",
      password: "SYNTHETIC_PASSWORD",
    }),
  );
  assert.equal(failed.status, 503);
  assert.deepEqual(bad.deleted, []);
  privacy(failed);
  assert.deepEqual(source.stats(), { reads: 0, cancels: 1 });
  delete process.env.MEDUSA_PUBLISHABLE_KEY;
  const noKey = fixture();
  assert.equal((await noKey.GET()).status, 503);
  assert.equal(noKey.calls.length, 0);
});
