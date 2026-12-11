# Local-template shell refresh — 2026-12-09

> **Latest storefront correction:** see [Furni port](FURNI-PORT.md) for the faithful-layout port and live Medusa guest cart. Earlier disconnected-storefront descriptions below are historical; dashboard operations and payment remain unconnected. Visual acceptance is still open.
## User correction applied

The visible roots are no longer near-identical component labs. Storefront uses Furni as an actual layout seed; merchant uses InApp. The original component labs remain independently available at `/en/dev/components` and `/ar/dev/components` on each application.

## Provenance and changes

| Local source | Adapted into bubbles |
|---|---|
| Furni `index.html`, `shop.html` | Navigation, split hero, collection introduction alongside a product row, shop-style grid. Furniture imagery and Bootstrap removed; soaps, bilingual copy, local preview dialogs, logical-direction styling and bubbles palette added. |
| InApp `src/index.html`, `src/inventory.html` | Desktop sidebar, mobile menu, topbar, four summary positions, two-panel overview and inventory table. Fake metrics/charts replaced with explicitly disconnected/empty states. |
| Nova shared foundation | Existing typography, Button/Card/Table/layout atoms and Base UI dialogs/drawers reused inside both template ports. User's palette replaces Nova's original warm colors. |
| Chatdeck supporting reference | App Router organization and supporting shell patterns informed the existing foundation; no claim of a newly copied Chatdeck widget in this refresh. |

Both ports use the same React/Tailwind/Base UI/Lucide stack. No Bootstrap, Tabler or ApexCharts runtime added. No new dependency required. Attribution and licenses are recorded in `THIRD_PARTY_NOTICES.md` and `docs/licenses/InApp-MIT.txt`.

## Exact palette

Foam White `#FCFDFD`; Aqua Foam `#E6F7F5`; Sparkling Mint `#0F7D73`; Periwinkle Calm `#664FB2`; Sunbeam Apricot `#F3A638`; Deep Teal Ink `#123C42`. Periwinkle is available as the candle-family token; no fabricated candle collection has been added just to use it. All six appear in the component-lab palette specimens.

## Verification after refresh

- `pnpm build`: backend and both frontends passed sequential production builds; storefront rebuilt after mobile header fix.
- `pnpm typecheck`: four tasks passed.
- `pnpm test:locale`: three groups passed.
- `pnpm test:contrast`: exact six-brand assertions and 17 contrast pairs passed.
- `pnpm test:shells`: both roots × Arabic/English × 320, 390, 768, 820, 1024, 1440 px; no document overflow; desktop WCAG A/AA axe scans; mobile drawers; storefront product dialogs; no captured page/hydration errors.
- `pnpm test:ui`: preserved component labs passed six-width checks, forms, focus/dialog behavior, table, action feedback, drawers and axe scans in both languages; root locale detection/manual preference persistence and no-JavaScript root headings also passed.
- Screenshot spot review: storefront English desktop and merchant Arabic mobile. Screenshots/logs remain ignored under `.local/`.
- Found and fixed a 320px storefront header overflow: reduced mobile wordmark and hid unavailable bag/account controls at small widths.

## Scope and acceptance

This is a template-based UI-shell refresh, not completion of the commerce milestones. Product rows/prices are explicitly sample content, not Medusa API reads. Account, bag and checkout are not functional. Merchant KPIs are disconnected, inventory rows sample, and orders/customers unavailable. Payment processing and ZATCA issuance/compliance are not implemented by these shells. Photography remains honestly labelled placeholders pending final media.

Historical taste-skill acceptance remains **OPEN 61, rounds exhausted**, preserved in `M2-DESIGN-GATE.md`. No gate reset, waiver or new pass is claimed. Automated accessibility/responsive checks do not replace visual acceptance. Production readiness and M2 signoff remain open.
