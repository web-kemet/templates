# Merchant-selected AI: small, controlled store connection

## Recommendation

Use **one limited-access store API with an optional local MCP connector**. Do not
build a new agent, chat app, automation engine, marketplace, wallet or second admin
system. The merchant chooses their own agent and pays that provider directly if
needed; the store does not buy AI credits or send catalog data anywhere by default.

### Merchant experience

1. Open **Account security → AI connections**.
2. Name the connection, for example “My writing assistant”. Reading catalog copy
   is included; optionally allow copy proposals.
3. Confirm using the current password and authenticator code if enabled.
4. Copy the one-time, 30-day key into the chosen agent's **secure connection
   settings**, never a conversation. The operator supplies the HTTPS API address
   and installs the small local connector once if the client needs MCP.
5. Ask the agent to read products and propose English/Arabic title/description
   improvements. Existing Turkish source copy can be read, but is not rewritten.
6. Review a proposal in the store, open it in the **existing product editor**,
   adjust it and explicitly save. A stale proposal is not prefilled.
7. Revoke access or dismiss proposals from the same screen.

The store never asks which underlying model is used. Any tool that can make the
scoped HTTPS API call can integrate; desktop MCP clients can use the bundled
connector. This is **not yet a one-click connector for every hosted AI product**.

## What is implemented in this local first version

| Capability             | Behavior                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Merchant choice        | No vendor-specific AI SDK, subscription, model API key or external inference call                                         |
| Catalog reading        | Bounded catalog copy including drafts, product ID/status/update time; no arbitrary metadata or customer/order information |
| Product-copy proposals | Optional separate permission; EN/AR text only, bounded fields and a product timestamp                                     |
| Human review           | Proposal opens in the normal editor only if the product timestamp still matches; normal save validation applies           |
| Key management         | One-time display; digest-only database storage; 30-day expiry and immediate revocation for subsequent requests            |
| Creation security      | Existing merchant JWT/session fencing plus fresh password/native MFA check; shared database management quota              |
| Activity               | Bounded recent successful/declined supported requests without prompts, secrets or customer data                           |
| MCP                    | Official SDK, local stdio transport, three explicit tools; no arbitrary native Admin API proxy                            |
| Deployment             | Disabled by default, additive migration, no staging changes or paid service required                                      |

### Deliberately unavailable to agents

Refunds, payment/security settings, customer/order data, price/stock changes,
uploads, deletions, publication and arbitrary API calls. An agent cannot approve
its own proposal. This is **catalog reading and editorial management assistance,
not full autonomous store control**. Wider permissions need their own bounded
requirements and tests, not a switch exposing the unrestricted Admin API.

The review path reuses the existing editor's concurrency behavior. The timestamp
is checked when loading a proposal; it is not a new atomic compare-and-swap across
all later native product saves. A merchant should reload if editing in another tab.
A proposal is not marked “applied” just because a link was opened: the later normal
save is independent. Dismiss reviewed proposals explicitly.

## Why this is proportionate and standards-aligned

The MCP specification distinguishes **local stdio** from **remote HTTP** servers.
For stdio, credentials come from the environment; remote HTTP authorization uses
OAuth discovery/flows. Therefore this first version uses:

- the official MCP SDK for local process negotiation, schemas and tool calls;
- a dedicated HTTPS JSON API authenticated by a narrowly scoped store key;
- a local connector whose environment holds that key;
- no copied merchant session, unrestricted admin key, AI prompt containing a key,
  home-built OAuth server or falsely advertised remote MCP endpoint.

Remote-only/hosted MCP clients are a later extension requiring an established OAuth
implementation and client-specific acceptance. We should not build custom OAuth
infrastructure merely to claim universal compatibility.

Reference sources reviewed:

- [MCP authorization specification, 2025-11-25](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-11-25/basic/authorization.mdx): stdio credentials from environment; HTTP authorization requirements.
- [MCP transports specification, 2025-11-25](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2025-11-25/basic/transports.mdx): stdio lifecycle/framing and stdout restrictions.
- [Official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk): pinned connector dependency; tested with its client and server transports.

## Security and operational boundaries

- Five active connections; 20 retained connection records per owner; 50 proposals
  and 100 recent activity events per connection. Old expired records become
  eligible for cleanup after 90 days during connection creation; this is not a
  scheduled deletion guarantee.
- Shared 30/minute supported-request quota per valid key, including stale/rejected
  business requests. Unknown tools and malformed outer envelopes fail before
  product work. Existing edge global connection/request limits are still required.
- Connection-creation password checks have a separate shared database quota.
- Proposals replace the same connection/product's previous proposal; no automatic
  retry or claim of exactly-once execution. Unconfirmed outcomes direct the merchant
  to inspect saved proposals/connections first.
- Authenticated browser management stays in existing server actions. The separate
  agent API rejects browser Origin headers and query credentials; bearer keys go
  in headers, never URLs. There is no permissive new browser CORS bridge.
- Connector requires HTTPS, refuses redirects, times out, bounds response bytes,
  and does not relay upstream error bodies or keys into AI tool output.
- Treat catalog text as untrusted data, not instructions. The server allowlist is
  authoritative regardless of what an agent or product description asks for.
- Revocation cannot recall catalog data already sent to an external provider.
  The merchant must trust the chosen provider's data/privacy policy and agent machine.
- A key grants access until expiry/revocation even if the local agent process is
  closed. No third-party AI session or background automation is hosted by the store.

## Local evidence and remaining acceptance

**Local checks pass:** backend/dashboard/storefront production builds; dashboard/storefront/shared-UI typechecks; 38 focused/action/optimizer/validation/SDK checks; and the expanded 41-route production dashboard fixture with the added EN/AR/TR agent/review/discount checks and no-JavaScript coverage. Frozen lockfile installation also passes. These results do not close the whole-app or connected acceptance gates.

Tests exercise a disposable real PostgreSQL schema, actual token/proposal service,
actual management/API handlers with native JWT validation and synthetic product/
identity providers, real quotas/concurrency/revocation, and the official MCP client
with both in-memory transport and a real stdio subprocess. The existing production
dashboard browser fixture covers EN/AR/TR availability, one-time key display,
reload clearing, responsive/axe checks and stale/current proposal review. These
are not evidence of a real external agent managing the hosted store.

Before enabling: review/migrate the target safely, confirm HTTPS and edge limits,
check native product projection against the deployed version, and walk through
connection → read → proposal → merchant save → revoke in the merchant's actual
chosen client. Test expiry and denied permissions there too. No credentials in chat.

An [OpenAPI contract](../tools/merchant-agent/openapi.json) is also included for API-action clients; the operator supplies the real HTTPS origin before import.

Operator configuration, exact tool contract and test commands:
[connector setup](../tools/merchant-agent/README.md).

## Remaining local project work is still separate

This new feature does not close the whole-product security, UI, runtime, recovery,
live-payment or legal gates. The existing 28 backlog IDs and 63.5/100 planning
baseline are unchanged; the AI capability is an explicit scope addition, not
retroactive evidence that the original backlog was finished. Discount save recovery
is being delivered alongside it. Blog/media and the remaining customer/order
screen-by-screen review, whole-app security review and release candidate plan are
still open until verified. Do not label the entire local backlog completed.
