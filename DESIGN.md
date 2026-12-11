# bubbles — design direction

> **Latest storefront correction:** see [Furni port](docs/FURNI-PORT.md) for the faithful-layout port and live Medusa guest cart. Earlier disconnected-storefront descriptions below are historical; dashboard operations and payment remain unconnected. Visual acceptance is still open.
**Milestone 2 / review draft.** Anti-slop mode: DURING (user-selected). This is the shared foundation, not a finished storefront or merchant application. Design-skill gate acceptance is tracked in `docs/M2-VERIFICATION.md`; do not infer a PASS from a successful build.

## Subject and scope

- **Final storefront:** physical products / `product`, site-kind `other`. Soap is the development vertical; the architecture must remain rebrandable. Photographs will lead actual product pages in M3. Stock/placeholder media is permitted by the user until final uploads.
- **Final merchant application:** `software`, its own working interface is the subject.
- **Current routes:** `/[ar|en]/` is now a Furni-derived storefront shell or InApp-derived merchant overview. `/[ar|en]/dev/components` preserves the independent component workspaces. All remain development previews and noindexed. Sample products are clearly marked; account/bag and unimplemented merchant operations are unavailable.
- **Sources:** Furni navbar, split hero and introduction/product-grid composition; InApp sidebar, toolbar, summary/panel and inventory-table structure. These are translated into shared Nova-derived atoms and Base UI composition patterns. Chatdeck informs App Router organization, not a second runtime UI system. No Bootstrap, ApexCharts, Tabler or Phosphor runtime imports.
- See `docs/TEMPLATE-REFRESH.md` for provenance, current checks and limitations. Historical design-gate findings remain open.

## Identity and dials

Fresh, calm, measured. The user-specified bubbles palette replaces the earlier warm Nova colors; no decorative bubble-circle motif. The wordmark is text, not a generated logo asset.

| Surface | Energy | Rhythm | Motion | Purpose |
|---|---:|---:|---:|---|
| Storefront | 2/5 | 3/5 | 2/5 | Photography and editorial type should carry product character; controls stay predictable. |
| Merchant | 1/5 | 2/5 | 1/5 | Dense tasks need stable positions, legible labels and clear state, not marketing effects. |
| Component workspace | 2/5 | 2/5 | 1/5 | Show the actual interactive primitives and localization behavior without pretending to sell products. |

## One visual system

`packages/ui/src/styles/globals.css` is the sole Tailwind v4 theme. Both Next apps import it unchanged. `packages/config/postcss.mjs` is the shared PostCSS configuration. No second theme/config and no dark-mode palette in this milestone.

| Token | Value | Reason |
|---|---|---|
| Foam White | `#FCFDFD` | Primary surface. |
| Aqua Foam | `#E6F7F5` | Soap tint and quiet regions. |
| Sparkling Mint | `#0F7D73` | Soap hero and primary actions. |
| Periwinkle Calm | `#664FB2` | Candle hero / secondary brand family, reserved for future candle content. |
| Sunbeam Apricot | `#F3A638` | Small joy accent; use ink rather than white text. |
| Deep Teal Ink | `#123C42` | Typography. |

Semantic borders, muted text and focus states remain derived utility roles. Exact six-brand values and 17 contrast pairs are checked by `pnpm test:contrast`.

Success and warning colors are reserved for labelled states. No status dots. Borders on decorative containers need not masquerade as control boundaries. All component colors are token references; the CSS theme is the only source of literal palette values.

### Type

- **Satoshi 400/500/700:** Latin body, labels, controls, data.
- **Gambarino 400:** Latin editorial headings in the component lab; the storefront uses Satoshi for its wordmark and headings. This is a deliberate adaptation of Nova's supplied editorial family, not a second body font. Purpose: distinguish the gentle bubbles identity from generic SaaS typography.
- **IBM Plex Sans Arabic 400/500/600:** Arabic body, headings and controls. Arabic has normal tracking, generous line height, and no letter-by-letter animation. It receives its own metrics instead of being squeezed into Latin line boxes.
- All fonts self-hosted/bundled; no Google Fonts requests. Nova font files are copied under the supplied commercial license. IBM Plex uses OFL; its notice is retained in `docs/licenses/`.
- Fluid display scale; controls/body remain readable on mobile. `Intl` handles currency, numbers and UTC example dates; identifiers and currency strings use `bdi` or explicit LTR isolation where appropriate.

### Shape, spacing and hierarchy

- 4px spacing base; 6px control radius, 16px card radius, 24px specimen frame. No capsule badges.
- One `Container`/`.wrap` contract; 24px mobile inset and 48px desktop inset in this workbench. Split-column internals must remain aligned. Desktop marketing-screen geometry still needs design-gate review before this is reused as a storefront page.
- `Section`, `Container`, `Stack`, `Grid`, `Heading`, `Text` and `Card` replace Astro runtime components. `ui-card-interactive` is the one lift contract for future linked cards; decorative cards do not lift.
- No generic three-column feature grid. The workbench separates controls and data examples into two task groups; foundations use a palette strip and a type/localization comparison.

### Buttons and movement

- One primary fill (clay), one outlined secondary style. `accent` is a semantic alias of primary, not a third visual button family. Destructive is reserved for actual destructive actions, not demonstrated here.
- **Nova's 600ms text-swap is omitted intentionally.** Repeating or replacing a label offers no additional information, introduces motion while reading Arabic, and makes action labels less stable. The purpose test favors stable text, a one-pixel hover/press and clear focus. No functionality depends on hover.
- `motion/react` is the only JavaScript animation library. `Reveal` gives a transform-only entrance; no content starts invisible or depends on JS to be readable.
- One type-led **word-highlight** moment is mounted in Foundations. Dealt with taste-skill (`seed=bubbles-foundations`, software / statement / scroll, excluding letter assembly because it disrupts Arabic shaping). React implementation preserves whole words and stays readable throughout; reduced motion presents full ink. No shader, timed tab, carousel, decorative loops or WebGL.
- Reduced-motion CSS removes movement and `MotionConfig` follows the user's preference. Drawer/dialog interaction is immediate, not delayed for an entrance animation.

## Shared component contracts

- Base-UI-backed Button, Checkbox, Dialog, Accordion and mobile drawer follow the selected shadcn composition pattern. Base UI owns modal focus trapping, Escape and focus restoration; no handwritten focus trap.
- Native Input, Select, Textarea and Label retain platform keyboard behavior. `FormField` supplies stable hint/error IDs, visible labels and inline errors. React Hook Form + Zod is the sole form approach.
- `Badge` names state with text as well as color. `Table` keeps semantic headers and an explicitly named horizontal scroll region; it does not squash columns until unreadable.
- Working specimens: quantity/size selection, explicit no-purchase action feedback, form validation, labelled filters/search, pagination, empty table, modal dialog, disclosures and mobile navigation.
- TanStack Query is the shared query/cache layer, instantiated once per app provider. No commerce queries are made in M2. Recharts is the selected/installed chart library, not a source of invented chart metrics in the workbench.
- Examples are not submitted to a server, persisted, or used for order creation. Form names/emails stay in component memory for the current visit only.

## Arabic, routing and direction

- `/ar/…` and `/en/…` prefix routing on **both** apps.
- Root navigation chooses a valid manual cookie, then quality-weighted `Accept-Language`, then configured fallback `en`. `ar-SA` and `ar-EG` resolve to Arabic. Browser/system language is represented by the HTTP header on the first request; no client-only language flash.
- Manual language links use `?lang=`. The shared Next proxy sets a validated, same-site, HttpOnly preference cookie and redirects to the same path in the new locale. Invalid locale/query values cannot become redirect destinations.
- URL locale controls the rendered page; no forced redirect away from an explicitly shared `/ar/` or `/en/` link. Cookie applies when resolving an unprefixed URL.
- `html[lang][dir]` is server-rendered; there is no client direction toggle and no suppression of hydration warnings. Native fonts must render before screenshots are assessed.
- Use logical start/end/padding/margin/border placement. Directional arrows mirror only when meaning is directional; product identifiers, email and numbers are isolated rather than manually reversed.

## Verification boundaries

Run `pnpm test:locale`, `pnpm test:contrast`, `pnpm test:ui`, `pnpm typecheck`, and `pnpm build`. Browser tests require both frontend servers and save scratch screenshots in ignored `.local/ui-checks/`. They check both apps/locales at six widths, real interactions, focus restoration, saved language preference and no-JS visibility. Axe is an automated scan, not a manual accessibility certification.

The taste-skill landing-page gate is also run, unmodified. Open findings must be reported rather than waived en masse or described as a PASS. M2 remains in review while that gate/design acceptance is unresolved. Do not start M3 or claim the public storefront is finished from this developer workbench.
