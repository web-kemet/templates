// Actual validation/actions transpiled in-memory; native auth/admin/Next effects are synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const ts = require("typescript");
function load(path, deps = {}, transport = fetch) {
  const module = { exports: {} };
  const js = ts.transpileModule(
    readFileSync(new URL("../apps/dashboard/" + path, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  new Function("require", "module", "exports", "fetch", js)(
    (id) => {
      if (id in deps) return deps[id];
      throw Error("Unexpected dependency: " + id);
    },
    module,
    module.exports,
    transport,
  );
  return module.exports;
}
const http = load("lib/merchant-http.ts");
const CSV = "text/csv; charset=utf-8",
  XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ORIGIN = "https://merchant.example.test";
function request(path, options = {}) {
  const req = new Request(ORIGIN + path, options);
  req.nextUrl = new URL(req.url);
  return req;
}
function privacy(response) {
  for (const [key, value] of Object.entries(http.merchantPrivateHeaders))
    assert.equal(response.headers.get(key), value, key);
}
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
function harness(
  path,
  {
    token = "SYNTHETIC_SESSION",
    upstream = () =>
      new Response("a,b\r\n1,2", { headers: { "content-type": CSV } }),
  } = {},
) {
  const calls = [];
  const deps = {
    "next/server": {},
    "next/headers": {
      cookies: async () => ({
        get: () => (token ? { value: token } : undefined),
      }),
    },
    "@bubbles/reporting": require("../../packages/reporting/index.cjs"),
  };
  const depth = path.split("/").length - 1;
  deps["../".repeat(depth) + "lib/merchant-http"] = http;
  const module = load(path, deps, async (url, init) => {
    calls.push({ url, init });
    return upstream(url, init);
  });
  return { ...module, calls };
}
const downloads = [
  [
    "app/api/merchant/product-imports/download/route.ts",
    "/api/merchant/product-imports/download?template=csv",
    1024 * 1024,
  ],
  [
    "app/api/merchant/reports/route.ts",
    "/api/merchant/reports?format=csv",
    8 * 1024 * 1024,
  ],
  [
    "app/api/merchant/products/export/route.ts",
    "/api/merchant/products/export",
    4 * 1024 * 1024,
  ],
];
test("bounded login read stops at byte limit for absent/lying length and cancels without draining", async () => {
  for (const length of [null, "1"]) {
    const s = tracked([
      new Uint8Array(2000),
      new Uint8Array(2000),
      new Uint8Array(2000),
      new Uint8Array(2000),
    ]);
    const headers = new Headers(
      length === null ? {} : { "content-length": length },
    );
    await assert.rejects(
      http.boundedMerchantBody({ headers, body: s.body }, 4096),
      (e) => e instanceof http.MerchantBodyError && e.status === 413,
    );
    assert.deepEqual(s.stats(), { reads: 3, cancels: 1 });
  }
  for (const length of ["99999", "-1", "nonsense"]) {
    const s = tracked([new Uint8Array(9000)]);
    await assert.rejects(
      http.boundedMerchantBody(
        { headers: new Headers({ "content-length": length }), body: s.body },
        4096,
      ),
      http.MerchantBodyError,
    );
    assert.deepEqual(s.stats(), { reads: 0, cancels: 1 });
  }
  assert.equal(
    (
      await http.boundedMerchantBody(
        { headers: new Headers(), body: new Response("é".repeat(2048)).body },
        4096,
      )
    ).byteLength,
    4096,
  );
});
test("policy browser origins reject missing/null/foreign/sibling/downgraded and ambiguous origins", () => {
  for (const origin of [
    undefined,
    "null",
    "https://elsewhere.test",
    "https://sibling.example.test",
    "http://merchant.example.test",
    "https://user@merchant.example.test",
    ORIGIN + "/extra",
  ])
    assert.equal(
      http.merchantBrowserOrigin(
        request("/", {
          headers: {
            host: "merchant.example.test",
            ...(origin ? { origin } : {}),
          },
        }),
        ORIGIN,
      ),
      false,
      String(origin),
    );
  assert.equal(
    http.merchantBrowserOrigin(
      request("/", { headers: { origin: ORIGIN } }),
      ORIGIN,
    ),
    true,
  );
  assert.equal(
    http.merchantBrowserOrigin(
      request("/", {
        headers: { origin: ORIGIN, "sec-fetch-site": "cross-site" },
      }),
      ORIGIN,
    ),
    false,
  );
  assert.equal(
    http.merchantBrowserOrigin(
      request("/", {
        headers: { origin: ORIGIN, host: "merchant.example.test" },
      }),
    ),
    true,
  );
  assert.equal(
    http.merchantBrowserOrigin(
      new Request("http://internal.test/", {
        headers: {
          origin: ORIGIN,
          "x-forwarded-host": "merchant.example.test",
          "x-forwarded-proto": "https",
        },
      }),
    ),
    true,
  );
  assert.equal(
    http.merchantBrowserOrigin(
      request("/", {
        headers: {
          origin: ORIGIN,
          "x-forwarded-host": "merchant.example.test,evil.test",
        },
      }),
    ),
    false,
  );
  assert.equal(
    http.merchantBrowserOrigin(
      request("/", {
        headers: { origin: ORIGIN, "x-forwarded-proto": "https,http" },
      }),
    ),
    false,
  );
});
test("private download routes admit only cookie-authenticated non-cross-site requests with no upstream work on refusal", async () => {
  for (const [path, url] of downloads) {
    const anonymous = harness(path, { token: null });
    const a = await anonymous.GET(request(url));
    assert.equal(a.status, 401);
    privacy(a);
    assert.equal(anonymous.calls.length, 0);
    const t = harness(path);
    const r = await t.GET(
      request(url, { headers: { "sec-fetch-site": "cross-site" } }),
    );
    assert.equal(r.status, 403);
    privacy(r);
    assert.equal(t.calls.length, 0);
    const bad = await t.GET(
      request(
        url + "&unexpected=1".replace("&", url.includes("?") ? "&" : "?"),
      ),
    );
    assert.equal(bad.status, 400);
    assert.equal(t.calls.length, 0);
  }
});
test("downloads preserve bounded file bytes and use fixed backend paths/no-store/no redirects", async () => {
  for (const [path, url] of downloads) {
    const bytes = Buffer.from("\uFEFFa,b\r\nصابون,Çilek\r\n");
    const t = harness(path, {
      upstream: () =>
        new Response(bytes, {
          headers: {
            "content-type": CSV,
            "set-cookie": "UPSTREAM_SECRET",
            "x-upstream-secret": "NEVER_ECHO",
          },
        }),
    });
    const r = await t.GET(request(url));
    assert.equal(r.status, 200);
    privacy(r);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), bytes);
    assert.match(
      r.headers.get("content-disposition"),
      /^attachment; filename="[a-z0-9-]+\.csv"$/,
    );
    assert.equal(r.headers.has("set-cookie"), false);
    assert.equal(r.headers.has("x-upstream-secret"), false);
    assert.equal(t.calls.length, 1);
    assert.equal(t.calls[0].init.redirect, "error");
    assert.equal(t.calls[0].init.cache, "no-store");
    assert.equal(
      t.calls[0].init.headers.authorization,
      "Bearer SYNTHETIC_SESSION",
    );
  }
});
test("unexpected successful MIME types and oversized files fail opaque and cancel upstream streams", async () => {
  for (const [path, url, max] of downloads) {
    for (const type of [
      "text/html",
      "application/json",
      XLSX,
      "text/csv-injected",
      "",
    ]) {
      const stream = tracked([Buffer.from("NEVER_ECHO_PRIVATE_UPSTREAM")]);
      const t = harness(path, {
        upstream: () =>
          new Response(stream.body, {
            headers: type ? { "content-type": type } : {},
          }),
      });
      const r = await t.GET(request(url));
      assert.equal(r.status, 503, path + " " + type);
      privacy(r);
      assert.equal((await r.text()).includes("NEVER_ECHO"), false);
      assert.deepEqual(stream.stats(), { reads: 0, cancels: 1 });
    }
    const stream = tracked([
      new Uint8Array(max),
      new Uint8Array(1),
      new Uint8Array(100),
    ]);
    const t = harness(path, {
      upstream: () =>
        new Response(stream.body, { headers: { "content-type": CSV } }),
    });
    assert.equal((await t.GET(request(url))).status, 503);
    assert.deepEqual(stream.stats(), { reads: 2, cancels: 1 });
  }
});
test("template/reference/results and direct/job spreadsheet formats remain fixed and compatible", async () => {
  const path = downloads[0][0];
  for (const q of [
    "template=csv",
    "template=tr-csv",
    "reference=1",
    "id=imp_" + "a".repeat(32),
    "template=xlsx",
    "template=tr-xlsx",
  ]) {
    const xlsx = q.includes("xlsx"),
      t = harness(path, {
        upstream: () =>
          new Response(xlsx ? "ZIP_BYTES" : "CSV_BYTES", {
            headers: { "content-type": xlsx ? XLSX : CSV },
          }),
      });
    const r = await t.GET(
      request("/api/merchant/product-imports/download?" + q),
    );
    assert.equal(r.status, 200);
    assert.ok(
      r.headers.get("content-disposition").endsWith(xlsx ? '.xlsx"' : '.csv"'),
    );
    if (q === "template=tr-xlsx")
      assert.ok(
        t.calls[0].url.endsWith(
          "/admin/product-imports/template?format=xlsx&language=tr",
        ),
      );
  }
  for (const query of ["format=xlsx", "job=rpt_" + "a".repeat(32)]) {
    const t = harness(downloads[1][0], {
      upstream: () =>
        new Response("ZIP_BYTES", {
          headers: {
            "content-type": XLSX,
            "content-disposition":
              'attachment; filename="payment-movements-v1.xlsx"',
          },
        }),
    });
    const r = await t.GET(request("/api/merchant/reports?" + query));
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("content-type"), XLSX);
    if (query.startsWith("job"))
      assert.equal(
        r.headers.get("content-disposition"),
        'attachment; filename="payment-movements-v1.xlsx"',
      );
  }
});
test("upstream download failures cancel bodies and never expose their private response", async () => {
  for (const [path, url] of downloads) {
    const source = tracked([Buffer.from("UPSTREAM_PRIVATE_SENTINEL")]);
    const f = harness(path, {
      upstream: () =>
        new Response(source.body, {
          status: 403,
          headers: { "content-type": "application/json" },
        }),
    });
    const result = await f.GET(request(url));
    assert.equal(result.status, 403);
    privacy(result);
    assert.equal(
      (await result.text()).includes("UPSTREAM_PRIVATE_SENTINEL"),
      false,
    );
    assert.deepEqual(source.stats(), { reads: 0, cancels: 1 });
  }
});
class NextResponse extends Response {
  constructor(body, init) {
    super(body, init);
    this.issued = [];
    this.deleted = [];
    this.cookies = {
      set: (...args) => this.issued.push(args),
      delete: (...args) => this.deleted.push(args),
    };
  }
  static json(data, init) {
    return new NextResponse(JSON.stringify(data), init);
  }
}
function loginFixture() {
  const calls = [];
  const { POST } = load("app/api/merchant/login/route.ts", {
    "../../../../lib/merchant-http": http,
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (["en", "ar", "tr"].includes(v) ? v : "en"),
    },
    "next/server": { NextResponse },
    "../../../../lib/merchant-authenticate": {
      authenticateMerchant: async (form) => {
        calls.push({ kind: "authenticate", values: Object.fromEntries(form) });
        return "SYNTHETIC_FINAL_TOKEN";
      },
    },
    "../../../../lib/merchant-cookie": {
      merchantCookieOptions: async () => ({
        httpOnly: true,
        sameSite: "lax",
        secure: true,
      }),
    },
    "../../../../lib/merchant-auth-trace": {
      traceMerchantAuth: async () => {},
    },
  });
  return { POST, calls };
}
function loginRequest(body, headers = {}) {
  return request("/api/merchant/login", {
    method: "POST",
    body,
    duplex: "half",
    headers: {
      host: "merchant.example.test",
      origin: ORIGIN,
      "content-type": "application/x-www-form-urlencoded",
      ...headers,
    },
  });
}
test("actual login route refuses oversized/chunked/ambiguous forms before authentication with private errors", async () => {
  const t = loginFixture();
  for (const [body, headers, status] of [
    ["x".repeat(4097), {}, 413],
    ["email=a%40b.test&email=c%40d.test&password=secret", {}, 400],
    ["password=secret&unexpected=1", {}, 400],
    [
      "email=a",
      { "content-type": "application/x-www-form-urlencoded-extra" },
      415,
    ],
    ["email=a", { origin: "https://elsewhere.test" }, 403],
  ]) {
    const r = await t.POST(loginRequest(body, headers));
    assert.equal(r.status, status);
    privacy(r);
    assert.equal((await r.text()).includes("secret"), false);
  }
  const stream = tracked([
    Buffer.alloc(3000),
    Buffer.alloc(3000),
    Buffer.alloc(3000),
  ]);
  const r = await t.POST(loginRequest(stream.body));
  assert.equal(r.status, 413);
  assert.deepEqual(stream.stats(), { reads: 2, cancels: 1 });
  assert.equal(t.calls.length, 0);
});
test("bounded native login still issues only the authenticated final cookie and 303 session check", async () => {
  const t = loginFixture(),
    r = await t.POST(
      loginRequest(
        "locale=tr&email=merchant%40example.test&password=sentinel&mfa_code=123456",
      ),
    );
  assert.equal(r.status, 303);
  privacy(r);
  assert.equal(r.headers.get("location"), "/api/merchant/session?locale=tr");
  assert.equal(t.calls.length, 1);
  assert.equal(t.calls[0].values.mfa_code, "123456");
  assert.equal(r.issued.length, 1);
  assert.equal(r.issued[0][0], "bubbles-merchant");
  assert.equal(r.issued[0][1], "SYNTHETIC_FINAL_TOKEN");
});
test("actual policy upload route rejects foreign or absent origins before body parsing or forwarding", async (t) => {
  const previous = process.env.MERCHANT_DASHBOARD_ORIGIN;
  process.env.MERCHANT_DASHBOARD_ORIGIN = ORIGIN;
  t.after(() => {
    if (previous === undefined) delete process.env.MERCHANT_DASHBOARD_ORIGIN;
    else process.env.MERCHANT_DASHBOARD_ORIGIN = previous;
  });
  const f = harness("app/api/merchant/policy-documents/route.ts", {
    upstream: () => Response.json({ text: "Extracted synthetic policy" }),
  });
  for (const origin of [
    undefined,
    "null",
    "https://sibling.example.test",
    "http://merchant.example.test",
  ]) {
    const body = tracked([Buffer.from("NEVER_PARSE")]);
    const r = await f.POST(
      request("/api/merchant/policy-documents?format=txt", {
        method: "POST",
        duplex: "half",
        body: body.body,
        headers: {
          "content-type": "application/octet-stream",
          ...(origin ? { origin } : {}),
        },
      }),
    );
    assert.equal(r.status, 403);
    privacy(r);
    assert.equal(body.stats().reads, 0);
    await body.body.cancel();
  }
  assert.equal(f.calls.length, 0);
  const accepted = await f.POST(
    request("/api/merchant/policy-documents?format=txt", {
      method: "POST",
      body: "Synthetic policy",
      headers: { origin: ORIGIN, "content-type": "application/octet-stream" },
    }),
  );
  assert.equal(accepted.status, 200);
  privacy(accepted);
  assert.deepEqual(await accepted.json(), {
    text: "Extracted synthetic policy",
  });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].init.redirect, "error");
  const payload = JSON.parse(f.calls[0].init.body);
  assert.equal(
    Buffer.from(payload.content, "base64").toString(),
    "Synthetic policy",
  );
});
test("actual authenticated admin transport refuses upstream redirects rather than following them", async (t) => {
  const { createServer } = await import("node:http");
  let destinationCalls = 0;
  const server = createServer((req, res) => {
    if (req.url === "/admin/users/me") {
      res.writeHead(302, { location: "/unexpected" });
      res.end();
    } else {
      destinationCalls++;
      res.end('{"user":{"id":"unexpected"}}');
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => new Promise((ok) => server.close(ok)));
  const previous = process.env.MEDUSA_BACKEND_URL;
  process.env.MEDUSA_BACKEND_URL = "http://127.0.0.1:" + server.address().port;
  t.after(() => {
    if (previous === undefined) delete process.env.MEDUSA_BACKEND_URL;
    else process.env.MEDUSA_BACKEND_URL = previous;
  });
  const module = load("lib/medusa-admin.ts", {
    "server-only": {},
    "./merchant-auth-trace": { traceMerchantAuth: async () => {} },
    react: { cache: (f) => f },
    "next/headers": {
      cookies: async () => ({ get: () => ({ value: "SYNTHETIC_SESSION" }) }),
    },
    "next/navigation": {
      redirect: () => {
        throw Error("redirect");
      },
    },
  });
  await assert.rejects(module.admin("/users/me"));
  assert.equal(destinationCalls, 0);
});

test("native login pins the complete public Origin and rejects ambiguous proxy and downgraded origins before authentication", async (t) => {
  const previous = process.env.MERCHANT_DASHBOARD_ORIGIN;
  t.after(() => {
    if (previous === undefined) delete process.env.MERCHANT_DASHBOARD_ORIGIN;
    else process.env.MERCHANT_DASHBOARD_ORIGIN = previous;
  });
  const fixture = loginFixture();
  process.env.MERCHANT_DASHBOARD_ORIGIN = ORIGIN;
  for (const headers of [
    { origin: "http://merchant.example.test" },
    { origin: "https://foreign.test", "x-forwarded-host": "foreign.test" },
    { origin: "https://merchant.example.test:444" },
    { origin: ORIGIN + "/" },
    { origin: "null" },
    { origin: ORIGIN, "sec-fetch-site": "cross-site" },
  ]) {
    const response = await fixture.POST(loginRequest("email=a", headers));
    assert.equal(response.status, 403);
    privacy(response);
    assert.equal(response.issued.length, 0);
  }
  assert.equal(fixture.calls.length, 0);
  // Public pin deliberately ignores internal reverse-proxy Host/scheme.
  const allowed = await fixture.POST(
    loginRequest("locale=ar", {
      host: "internal:3000",
      "x-forwarded-proto": "http",
    }),
  );
  assert.equal(allowed.status, 303);
  assert.equal(fixture.calls.length, 1);
  delete process.env.MERCHANT_DASHBOARD_ORIGIN;
  for (const headers of [
    { origin: "http://merchant.example.test" },
    { "x-forwarded-host": "merchant.example.test, foreign.test" },
    { "x-forwarded-proto": "https,http" },
  ]) {
    const response = await fixture.POST(loginRequest("email=a", headers));
    assert.equal(response.status, 403);
  }
  assert.equal(fixture.calls.length, 1);
});

function recoveryFixture({
  token = "SYNTHETIC_SESSION",
  upstream = () => Response.json({ ok: true }),
} = {}) {
  const calls = [];
  const module = load(
    "app/api/merchant/security/[action]/route.ts",
    {
      "../../../../../lib/merchant-http": http,
      "@bubbles/locale/merchant": {
        merchantLocale: (v) => (["en", "ar", "tr"].includes(v) ? v : "en"),
      },
      "next/server": { NextResponse },
      "next/headers": {
        cookies: async () => ({
          get: () => (token ? { value: token } : undefined),
        }),
      },
    },
    async (url, init) => {
      calls.push({ url, init });
      return upstream();
    },
  );
  return {
    calls,
    post: (action, body, headers = {}) =>
      module.POST(
        request("/api/merchant/security/" + action, {
          method: "POST",
          body:
            typeof body === "object" && !(body instanceof ReadableStream)
              ? JSON.stringify(body)
              : body,
          duplex: "half",
          headers: {
            origin: ORIGIN,
            "content-type": "application/json",
            ...headers,
          },
        }),
        { params: Promise.resolve({ action }) },
      ),
  };
}
function recoveryEnvironment(t) {
  const env = {
    MERCHANT_DASHBOARD_ORIGIN: ORIGIN,
    MERCHANT_AUTH_EMAIL_ENABLED: "true",
    MERCHANT_AUTH_BRIDGE_SECRET: "SYNTHETIC_BRIDGE_".repeat(3),
    MEDUSA_BACKEND_URL: "https://native.example.test",
  };
  const previous = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, env);
  t.after(() => {
    for (const [key, value] of Object.entries(previous))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });
}
test("account recovery rejects inherited/unknown actions, wrong types/origins and bounded body failures before upstream work", async (t) => {
  recoveryEnvironment(t);
  const f = recoveryFixture();
  for (const action of ["__proto__", "constructor", "toString", "unknown"]) {
    const r = await f.post(action, {});
    assert.equal(r.status, 404);
    privacy(r);
  }
  for (const [body, headers, status] of [
    [
      { email: "merchant@example.test" },
      { origin: "http://merchant.example.test" },
      403,
    ],
    [
      { email: "merchant@example.test" },
      { "content-type": "application/json-extra" },
      415,
    ],
    [{ email: "merchant@example.test" }, { "content-length": "-1" }, 400],
    [{ email: "merchant@example.test" }, { "content-length": "99999" }, 413],
    ["x".repeat(6145), {}, 413],
    ["null", {}, 400],
    ["[]", {}, 400],
    [
      { email: "merchant@example.test", authorization: "PRIVATE_SENTINEL" },
      {},
      400,
    ],
  ]) {
    const r = await f.post("reset-request", body, headers);
    assert.equal(r.status, status);
    privacy(r);
    assert.equal((await r.text()).includes("PRIVATE_SENTINEL"), false);
  }
  const stream = tracked([
    Buffer.alloc(4000),
    Buffer.alloc(4000),
    Buffer.alloc(4000),
  ]);
  const r = await f.post("reset-request", stream.body, {
    "content-length": "1",
  });
  assert.equal(r.status, 413);
  assert.deepEqual(stream.stats(), { reads: 2, cancels: 1 });
  assert.equal(f.calls.length, 0);
});
test("all four recovery actions use fixed private paths, bounded payloads, redirect refusal and correct credential sources", async (t) => {
  recoveryEnvironment(t);
  const f = recoveryFixture();
  for (const [action, body, path, auth, payload, status] of [
    [
      "reset-request",
      { email: "Merchant@EXAMPLE.test", locale: "tr" },
      "/integrations/merchant-auth/reset/request",
      undefined,
      { email: "merchant@example.test", locale: "tr" },
      202,
    ],
    [
      "reset-confirm",
      { token: "SYNTHETIC_RESET_TOKEN", password: "SYNTHETIC_PASSWORD_123" },
      "/integrations/merchant-auth/reset/confirm",
      "Bearer SYNTHETIC_RESET_TOKEN",
      { password: "SYNTHETIC_PASSWORD_123" },
      200,
    ],
    [
      "verification-request",
      { locale: "ar" },
      "/admin/merchant-security",
      "Bearer SYNTHETIC_SESSION",
      { locale: "ar" },
      202,
    ],
    [
      "verification-confirm",
      { token: "SYNTHETIC_VERIFY_TOKEN" },
      "/integrations/merchant-auth/verification/confirm",
      undefined,
      { token: "SYNTHETIC_VERIFY_TOKEN" },
      200,
    ],
  ]) {
    const r = await f.post(action, body);
    assert.equal(r.status, status);
    privacy(r);
    assert.deepEqual(await r.json(), { success: true });
    const call = f.calls.at(-1);
    assert.equal(call.url, "https://native.example.test" + path);
    assert.equal(call.init.headers.authorization, auth);
    assert.equal(
      call.init.headers["x-merchant-auth-bridge"],
      process.env.MERCHANT_AUTH_BRIDGE_SECRET,
    );
    assert.deepEqual(JSON.parse(call.init.body), payload);
    assert.equal(call.init.redirect, "error");
    assert.equal(call.init.cache, "no-store");
    assert.deepEqual(
      r.deleted,
      action === "reset-confirm" ? [["bubbles-merchant"]] : [],
    );
  }
  const anonymous = recoveryFixture({ token: null });
  assert.equal(
    (await anonymous.post("verification-request", { locale: "en" })).status,
    401,
  );
  assert.equal(anonymous.calls.length, 0);
  const source = tracked([Buffer.from("UPSTREAM_PRIVATE_SENTINEL")]);
  const rejected = recoveryFixture({
    upstream: () => new Response(source.body, { status: 500 }),
  });
  const response = await rejected.post("reset-confirm", {
    token: "RESET",
    password: "SYNTHETIC_PASSWORD_123",
  });
  assert.equal(response.status, 400);
  privacy(response);
  assert.equal(
    (await response.text()).includes("UPSTREAM_PRIVATE_SENTINEL"),
    false,
  );
  assert.deepEqual(response.deleted, []);
  assert.deepEqual(source.stats(), { reads: 0, cancels: 1 });
});

test("session-check redirects and upstream outages remain private without disclosing authentication details", async () => {
  for (const state of ["absent", "valid", "invalid", "outage"]) {
    const calls = [];
    const { GET } = load("app/api/merchant/session/route.ts", {
      "../../../../lib/merchant-http": http,
      "@bubbles/locale/merchant": {
        merchantLocale: (v) => (["en", "ar", "tr"].includes(v) ? v : "en"),
      },
      "next/server": { NextResponse },
      "next/headers": {
        cookies: async () => ({ has: () => state !== "absent" }),
      },
      "../../../../lib/merchant-auth-trace": {
        traceMerchantAuth: async () => {},
      },
      "../../../../lib/medusa-admin": {
        currentMerchant: async () => {
          calls.push("currentMerchant");
          if (state === "outage") throw Error("UPSTREAM_PRIVATE_SENTINEL");
          return state === "valid" ? { id: "user_synthetic" } : null;
        },
      },
    });
    const r = await GET(request("/api/merchant/session?locale=tr"));
    privacy(r);
    assert.equal(r.status, state === "outage" ? 503 : 303);
    assert.equal(
      r.headers.get("location"),
      state === "outage"
        ? null
        : state === "valid"
          ? "/tr"
          : "/tr/login?error=" + (state === "absent" ? "cookie" : "auth"),
    );
    assert.equal((await r.text()).includes("UPSTREAM_PRIVATE_SENTINEL"), false);
    assert.equal(calls.length, state === "absent" ? 0 : 1);
  }
});
