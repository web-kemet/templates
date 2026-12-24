# Merchant AI connector (local MCP)

This is a small **stdio MCP server**, using the official TypeScript SDK. It calls
only the store's dedicated scoped agent API, never the native Admin API.

## One-time operator setup

1. Use the project's pinned Node/pnpm environment and `pnpm install --frozen-lockfile`.
2. Deploy the matching backend/dashboard and run the normal reviewed migrations.
   Enable `MERCHANT_AGENT_ENABLED=true` **only after HTTPS/edge/security review**.
   `MERCHANT_AUTH_SECURITY_ENABLED=true` and the existing merchant-security schema
   must be available. This does not require a new AI subscription or mail provider.
3. Tell the merchant where **Account security → AI connections** is located and
   supply their actual HTTPS backend API endpoint ending in
   `/integrations/merchant-agent`.
4. In the selected desktop agent's MCP settings, configure a local stdio server:

```json
{
  "mcpServers": {
    "my-store": {
      "command": "node",
      "args": ["/absolute/installed/project/tools/merchant-agent/index.mjs"],
      "env": {
        "BUBBLES_AGENT_URL": "https://YOUR-ACTUAL-BACKEND/integrations/merchant-agent",
        "BUBBLES_AGENT_KEY": "PASTE-THE-SCOPED-CONNECTION-KEY-IN-SECURE-SETTINGS"
      }
    }
  }
}
```

Replace placeholders in the agent's **secure connection settings**, not in chat.
Some clients use a different configuration format; follow their local-MCP setup.
The template is deliberately not a working URL or credential. Do not use a native
admin key, a merchant password or a login session token. Keep local configuration
files private and out of Git. No connector package is published or fetched by npx.

## Merchant steps

1. Open Account security → AI connections → create a named connection.
2. Reading product copy is included; optionally permit product-copy proposals.
3. Confirm with the current password and authenticator code if enabled.
4. Put the one-time key in the configured agent connection. It expires after 30 days.
5. Ask the agent to read catalog copy or prepare an English/Arabic copy proposal.
6. Review proposals on AI connections. Open a proposal in the product editor;
   nothing has been saved. Review/edit and explicitly save with existing controls.
7. Revoke the connection at any time, or dismiss an unwanted proposal.

## API-only clients

An [OpenAPI 3.1 contract](openapi.json) is included for clients that support HTTPS
API actions but not local MCP. An operator must replace its reserved example server
URL with the actual backend origin before import. Set the scoped key as Bearer
authentication in secure settings. This is an API integration, not HTTP MCP/OAuth.
Client schema-import support varies; selected-client acceptance remains required.

Example request body (with the scoped key in the Authorization header, not here):

```json
{ "tool": "list_products", "arguments": { "offset": 0 } }
```

## Tools and limits

- `list_products`: paginated catalog copy including drafts, IDs/status/update time; 20/page.
- `get_product`: current product copy and update time.
- `propose_product_copy`: bounded EN/AR titles/descriptions, based on the current
  update time. Saves only a review proposal, not a product or published change.

No arbitrary API forwarding, inventory, price, order/customer PII, refunds, payment
credentials, uploads, deletion, publication, account changes or background AI jobs.
Turkish source metadata is preserved by the existing editor, not rewritten or
invented by this connector. It is **not full autonomous store management**.

There are at most five active connections, 20 retained connection records per
owner, 50 proposals per connection and 100 recent activity records per connection.
Valid-key supported requests consume a shared DB quota of 30/minute, including
rejected/stale requests. Unknown tools/invalid outer envelopes are rejected before
product work. The operator still needs normal edge request/body/connection limits.
The connector times out requests, refuses redirects, bounds responses and never
automatically retries. After an unconfirmed response, check proposals/connections
before retrying. Revocation cannot retract copy already sent to an external agent.

The key is stored as a SHA-256 digest server-side; the raw key is displayed only
in the creation response/page state, never retrievable from the database/list API.
Keep the page and agent machine private. Reload to clear the displayed key. A new
key is a separate explicitly created connection, not a recovered old secret.

## Compatibility boundary

Works with clients that can run local stdio MCP servers, or custom integrations
that can call the documented HTTPS JSON API. No claim of tested compatibility
with a named hosted AI product. It is **not** a remote HTTP MCP server. Online-only
MCP integrations generally require an OAuth-enabled remote server; that is a
future separately reviewed extension, not an API-key workaround for MCP OAuth.

## Local checks

```sh
pnpm --filter @bubbles/backend build
node --test tests/merchant-agent.test.mjs
node --test tools/merchant-agent/connector.test.mjs
```

The database tests use a disposable real PostgreSQL database with synthetic product
and identity services. MCP interoperability uses the official SDK client/server
in-memory transport and a real stdio subprocess. Dashboard/browser tests use the existing synthetic native
adapter. Actual selected-client/HTTPS/native-product acceptance is still required.
