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

## Compatibility remediation follow-up

The remaining build-chain findings are now remediated locally. `pnpm audit --prod --json` reports **zero known findings at this checkpoint** (0 critical/high/moderate/low). This does not establish absence of vulnerabilities or close F01. Earlier results of 21 high/6 moderate findings are historical, not the current audit result.

- `@mapbox/node-pre-gyp` uses scoped **tar 8.2.0**, with a maintained pnpm patch to adapt package creation, local/downloaded/authenticated extraction and package testing to the promise/web-stream API. Completion waits for extraction to finish, not merely download EOF. No archive-safety checks are disabled.
- `node-schedule` uses scoped **cron-parser 5.10.1**, with a three-line maintained patch replacing private CronDate imports and the parser entry point with public APIs.
- Scoped same-major updates: **ajv 8.20.0**, **semver 7.8.6**, and **glob 14.0.9** in the affected CLI/framework/admin-bundler chains. Existing safe archiver glob pin remains unchanged.
- Patches are version-specific, tracked under `patches/`, locked by pnpm hashes and copied into the Docker build before frozen installation. Frozen local installation passes. Do not manually edit installed node_modules or substitute a tar major override without the patch.

Six focused functional checks exercise real installed package commands: archive/nested byte round trips and error callbacks, mocked download/authenticated streams with real tar extraction, native sharp binary discovery through NFT, UTC/Istanbul/start/end/recurrence/rescheduling plus the actual application cron patterns, one-off execution/cancellation, and Docker patch-copy ordering. Cross-architecture archive fixtures intentionally skip dlopen; they are not a real binary download/provider acceptance claim. Image optimizer tests separately load and exercise the actual sharp binary.

### Maintenance and remaining limits

Retire each patch when an upstream node-pre-gyp/scheduler release supports the corresponding major dependency. Until then, upgrades must rebase the patch and rerun `pnpm test:dependency-compatibility` plus backend/build checks. There is no agent-connector code/feature change in this follow-up; that feature is on hold.

The inherited cva/TypeScript peer warning remains; forcing a TypeScript major upgrade solely to silence it is not part of this patch. Actual Docker image installation, target-host workers, restarts/in-flight replay and whole-app HTTP/security acceptance remain open. A registry audit is a point-in-time advisory lookup, not a security certificate.

## Verification boundary

Backend, dashboard and storefront builds pass after this compatibility patch. The 25 focused archive/scheduler/optimizer/product/discount checks pass; frozen installation and the production-dependency audit pass. Earlier UI/typecheck evidence remains historical and does not imply a new connected deployment test. Focused optimizer checks
exercise the new sharp binary; validation, action, agent database and official-SDK
connector tests exercise the updated dependency graph. The existing production
browser fixture covers merchant route/UI regressions, not every storefront flow
or framework endpoint. No Docker build was possible in this workspace.

Remaining F01 work also includes complete authentication/ownership/privacy/edge
review, HTTP isolation, secret handling and application-specific review. This
checkpoint is not a security certification, penetration test or production approval.
