import test from "node:test";
import assert from "node:assert/strict";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { configuration, createAgentServer, invoke } from "./index.mjs";
const env = {
  BUBBLES_AGENT_URL: "https://store.example.test/integrations/merchant-agent",
  BUBBLES_AGENT_KEY: "bsa_" + "a".repeat(43),
};
test("connector rejects unsafe destinations and missing credentials", () => {
  assert.equal(configuration(env).endpoint, env.BUBBLES_AGENT_URL);
  for (const url of [
    "http://store.example.test/integrations/merchant-agent",
    "https://u:p@store.example.test/integrations/merchant-agent",
    "https://store.example.test/admin",
    "https://store.example.test/integrations/merchant-agent?key=secret",
  ])
    assert.throws(() => configuration({ ...env, BUBBLES_AGENT_URL: url }));
  assert.throws(() =>
    configuration({ ...env, BUBBLES_AGENT_KEY: "admin-session" }),
  );
});
test("official SDK client negotiates and calls only three constrained tools", async () => {
  const requests = [];
  const server = createAgentServer(configuration(env), async (url, options) => {
    requests.push({ url, options });
    return new Response(JSON.stringify({ products: [{ id: "prod_sample" }] }), {
      headers: { "content-type": "application/json" },
    });
  });
  const client = new Client({
    name: "local-acceptance-client",
    version: "1.0.0",
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(a);
    await client.connect(b);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "get_product",
      "list_products",
      "propose_product_copy",
    ]);
    assert.equal(
      tools.find((t) => t.name === "propose_product_copy").annotations
        .readOnlyHint,
      false,
    );
    const result = await client.callTool({
      name: "list_products",
      arguments: { offset: 0 },
    });
    assert.equal(result.isError, undefined);
    assert.equal(
      JSON.parse(result.content[0].text).products[0].id,
      "prod_sample",
    );
    const r = requests[0];
    assert.equal(r.options.redirect, "error");
    assert.equal(
      r.options.headers.authorization,
      "Bearer " + env.BUBBLES_AGENT_KEY,
    );
    assert.equal(JSON.parse(r.options.body).tool, "list_products");
    const invalid = await client.callTool({
      name: "propose_product_copy",
      arguments: {
        product_id: "prod_sample",
        expected_updated_at: "2026-12-09T00:00:00Z",
        changes: { price: 1 },
      },
    });
    assert.equal(invalid.isError, true);
    assert.equal(requests.length, 1);
    const unknown = await client.callTool({
      name: "refund_order",
      arguments: {},
    });
    assert.equal(unknown.isError, true);
    assert.equal(requests.length, 1);
  } finally {
    await client.close();
    await server.close();
  }
});
test("connector never echoes upstream errors or automatically retries", async () => {
  let calls = 0;
  const config = configuration(env);
  await assert.rejects(
    () =>
      invoke(config, "list_products", {}, async () => {
        calls++;
        return new Response(env.BUBBLES_AGENT_KEY, { status: 503 });
      }),
    (e) => !e.message.includes(env.BUBBLES_AGENT_KEY),
  );
  assert.equal(calls, 1);
});

test("real stdio subprocess negotiates without HTTP or stdout contamination", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("./index.mjs", import.meta.url))],
    env: { PATH: process.env.PATH, ...env },
    stderr: "pipe",
  });
  const client = new Client({ name: "stdio-local-check", version: "1.0.0" });
  try {
    await client.connect(transport);
    const result = await client.listTools();
    assert.equal(result.tools.length, 3);
  } finally {
    await client.close();
  }
});
