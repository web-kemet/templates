# Local dependency remediation checkpoint

This is a dependency checkpoint, **not whole-application security acceptance**.
No VPS packages, services, deployment, credentials or staging data were changed.

## Changes

- Dashboard/storefront Next.js and the locale package's peer pin aligned to
  **16.5.3**. The forgotten locale peer pin otherwise retained the older framework
  and its image/CSS dependencies even after upgrading the applications.
- Backend image optimizer upgraded to **sharp 0.35.6**; locally loaded libvips
  reports **8.18.8**. Existing upload bounds/metadata stripping remain unchanged.
- Shared UI and new connector use **zod 4.6.7**; resolver package extension aligned.
- New MCP connector uses official SDK **1.32.3** rather than the initially selected
  1.27.1. Its optional HTTP dependency is pinned through a scoped override to
  **@hono/node-server 2.2.0** even though this connector exposes stdio only.
- Scoped same-major override for Medusa Cloud's **DOMPurify 3.5.2**. This does not
  enable the native admin dashboard or install a cloud service.

## Audit result and unresolved work

`pnpm audit --prod --json` initially reported **10 critical, 37 high, 28 moderate,
2 low** findings after the first connector dependency install. After these changes
it reports **0 critical, 21 high, 6 moderate, 0 low**. These are advisory counts,
not distinct vulnerable packages or proof of exploitability. The initial count
includes the first-pass connector dependencies; it is not a pre-feature baseline.

**The audit is not clean.** The 21 remaining high findings concern transitive
`tar@7.5.24` through:

`@medusajs/medusa → @medusajs/bundler → @vercel/nft → @mapbox/node-pre-gyp → tar`

The advertised fixes require tar 8. The installed upstream node-pre-gyp currently
requires tar 7 and uses its stream/callback interfaces. Forcing a major override
without a packaging/install compatibility migration is not an honest fix. This
needs a reviewed upstream upgrade or narrow maintained patch with build/archive/
install tests; it is **remaining local engineering**, not blocked on credentials.
Application CSV/XLSX uploads do not intentionally expose this tar extraction path,
but that observation does not waive build/supply-chain risk or establish safety.

Other moderate findings concern transitive ajv, glob, semver, cron-parser and tar.
Major-version overrides for these are not automatically safe. The native dashboard
also still reports an inherited cva/TypeScript peer-version warning. Neither issue
is hidden by claiming successful builds establish security.

## Verification boundary

Backend, dashboard and storefront builds pass, alongside dashboard/storefront/shared-UI typechecks and 38 focused regression checks. The expanded 41-route production dashboard fixture passes. Focused optimizer checks
exercise the new sharp binary; validation, action, agent database and official-SDK
connector tests exercise the updated dependency graph. The existing production
browser fixture covers merchant route/UI regressions, not every storefront flow
or framework endpoint. No Docker build was possible in this workspace.

Remaining F01 work also includes complete authentication/ownership/privacy/edge
review, HTTP isolation, secret handling and application-specific review. This
checkpoint is not a security certification, penetration test or production approval.
