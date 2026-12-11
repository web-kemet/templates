# Milestone 2 — implementation and verification

> **Latest storefront correction:** see [Furni port](FURNI-PORT.md) for the faithful-layout port and live Medusa guest cart. Earlier disconnected-storefront descriptions below are historical; dashboard operations and payment remain unconnected. Visual acceptance is still open.
**Status: implemented preview; design acceptance OPEN.** See [full design gate](M2-DESIGN-GATE.md). Do not treat this as a finished public storefront or a completed M2 acceptance.

## Delivered

- `apps/storefront` on port 3000 and `apps/dashboard` on port 3001: Next 16.2.11 / React 19.2.4 / TypeScript shells.
- Shared `packages/ui`, `packages/config` and `packages/locale`.
- One Tailwind v4 theme/PostCSS contract, one Lucide icon set, one `motion/react` animation layer, one TanStack Query provider, one RHF/Zod form approach, Recharts selected/installed (no fabricated dashboard chart).
- Nova-derived atoms/layouts and Base-UI-backed shadcn-pattern primitives. English/Arabic content; self-hosted Latin/Arabic fonts; typed locale resolution and prefix routing.
- `/en/dev/components` and `/ar/dev/components` on both apps. Root now presents distinct Furni/InApp-derived development shells; labs stay on their own routes. See [template refresh](TEMPLATE-REFRESH.md) for current checks. Commerce operations are not connected.
- `DESIGN.md`: purpose of palette, font selection, geometry, accent placement, motion, dials, Arabic handling and the deliberate rejection of repeated-label text-swap.

## Passed

| Check | Result |
|---|---|
| Dependency installation / single lockfile | Passed |
| `pnpm typecheck` | Passed (backend, UI and both frontends) |
| `pnpm build` | Passed (backend + both Next apps, sequential builds) |
| `pnpm test:locale` | Three test groups passed: weighting/regional tags, invalid values, cookie precedence/direction |
| `pnpm test:contrast` | All defined palette/control pairs passed; secondary text 8.26:1 on paper, 7.39:1 on linen; control borders 4.30:1 on paper |
| `pnpm test:ui` | Both apps, both languages, 320/390/768/820/1024/1440 widths; no viewport overflow |
| axe WCAG A/AA scans | Zero violations in the four scanned desktop page states; not a manual accessibility certification |
| Dialog | Open/close, Escape, focus trapping and focus return passed |
| Forms | Localized visible labels, inline error messages, valid submission feedback; no network submission |
| Example data UI | Search, filtering structure, empty state and pagination; preview-only quantity/action feedback |
| Mobile navigation | Opens and closes with Escape; translated drawer |
| Language choice | Arabic browser preference used on first visit; manual English choice persisted across root revisit |
| Reduced motion | Preference emulation recognized; CSS/Motion reduced-motion implementation present |
| No JavaScript | Main content visible in Arabic on both apps |
| Runtime | No page errors or hydration-error console messages in the final production-browser test |

Screenshots for all viewport/app/locale combinations are scratch artifacts in ignored `.local/ui-checks/`, not committed assets. Root preferences are server-rendered; there is no client-only language flash.

## Open / not tested

- **Taste-skill gate: OPEN, 61 findings, no waivers.** Full report preserved separately. This blocks M2 design sign-off and M3 progression.
- Its latest gate target was the English storefront workbench; do not imply the full gate passed on every route/language.
- Full-page manual keyboard/screen-reader review, browser matrix (Safari/Firefox), extended mobile landscape and zoom testing remain.
- Lighthouse/performance scores have not been measured. No score targets are represented as achieved.
- Commerce/API integration is intentionally absent from these UI previews. Backend M1 tests are separate; they were not used to pretend that preview controls make real purchases.

## Reproduce

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
# Separate terminals (production-build previews):
pnpm --filter @bubbles/storefront start
pnpm --filter @bubbles/dashboard start
# Then:
pnpm test:locale
pnpm test:contrast
pnpm test:ui
```

For development use `pnpm dev:storefront` / `pnpm dev:dashboard`. Both use webpack, matching the production compiler: Turbopack had cross-workspace CSS resolution failures for the single shared Tailwind theme in this sandbox. This is one stack, not duplicate styling configs. Builds run sequentially to fit sandbox memory. Explicit dev origins include the Arena preview domain and loopback for tests. No frontend makes browser requests to a localhost backend.

Browser tests use the npm-distributed Chromium package and its bundled Linux NSS/NSPR libraries because apt/browser downloads are unavailable here. On another development host an installed Chrome path can be supplied through `CHROME_PATH`. Test screenshots use `caret: initial` so the screenshot tool does not inject caret attributes into a still-hydrating input.

A package extension pins the Zod peer for `@hookform/resolvers@5.2.2` to the frontend's Zod 4.4.2. It avoids accidentally resolving the backend's transitive Zod version; it does not force all of Medusa onto the frontend schema version. The known Medusa built-in-dashboard `cva` TypeScript peer warning remains backend-transitive; no second frontend component library was introduced.
