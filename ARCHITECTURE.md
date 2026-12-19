# E-Commerce Platform — Architecture Blueprint (Phase 1 + Approved Decisions)

> **Reading notice:** the milestone status statements below are historical, not the current delivery ledger. Later approved requirements/corrections supersede old “one milestone per session”, staff/warehouse, gateway and incomplete-dashboard statements. Use the [product delivery report/master checklist](docs/PRODUCT-DELIVERY-REPORT.md) for current scope, progress and remaining work; use [requirements](REQUIREMENTS-AND-ROADMAP.md) for unresolved obligations. The original blueprint is preserved for traceability, not as proof those features shipped.

**Status:** `APPROVED — Milestone 2 in progress; design gate OPEN` · **Branch:** `arena/36416a84-templates` · **Date:** 2026-12-09
**Latest user-authorized correction:** Furni-first visual port plus live catalog/guest cart/address/shipping wiring is implemented; see `docs/FURNI-PORT.md`. This explicitly overrides earlier “do not start M3” restrictions only for that requested correction. It does not mark M2 accepted or full M3 complete. Historical milestone records below are preserved.

**Latest account continuation:** the user’s next continuation adds customer registration/sign-in, profile, saved addresses and scoped order-history reads; see `docs/CUSTOMER-ACCOUNTS.md`. The subsequent merchant slice now implements authenticated product draft creation, basic information editing, publication and confirmed removal; discount management remains unimplemented. No account security/production or design-gate acceptance is implied.

**Scope of this document:** Approved blueprint + milestone implementation/verification records. One milestone per session; checklist in §7 is updated after each.
**Engine:** Medusa v2 (backend/commerce) · **Storefront:** Next.js (App Router) · **Dashboard:** Next.js (App Router, custom admin)
**Design law:** `taste-skill` (Leonxlnx) + `anti-slop` (miqdadbadjuber, mode: **DURING**) + Nova `DESIGN_RULES.md` / `design/nova.md`
**License basis:** Commercial & White-Label License Agreement (Themewagon → Webkmt, 2026-12-06) — heavy modification, rebrand, and AI refactoring are explicitly permitted; raw-template redistribution is not. See §9.
**Store vertical:** Generic, customizable, production-ready template. Seed vertical: **soap brand “bubbles”** (media uploaded at end of development; stock/placeholder images during development).
**Payments:** Stripe, Moyasar, Apple Pay, Tabby, Tamara, mada, STC Pay, iyzico, PayTR + built-in **ZATCA e-invoicing** + **15% VAT** option (Saudi). See §5.1.
**Internationalization:** Fully responsive, **Arabic-first RTL-optimized**, language follows the user's system settings (with manual override). See §5.8.

> **How to review:** §0 records approved decisions. §7 is the live execution checklist — one milestone per session. Resolved open questions are in §8.

---

## 0. Decisions at a glance

| # | Decision | Choice | Why |
|---|----------|--------|-----|
| D1 | Monorepo | pnpm + Turborepo, `apps/backend`, `apps/storefront`, `apps/dashboard`, `packages/ui`, `packages/config`, `packages/medusa-sdk` | Single lockfile, shared tokens/UI, independent deploys. Node 22 (verified in sandbox). |
| D2 | Storefront framework | **Next.js 16 (App Router) + React 19 + TypeScript** | Medusa JS SDK is Next-first; dynamic cart/checkout/account need server components + client islands. Astro (Nova's framework) is static-first and would fight commerce state. |
| D3 | Dashboard framework | **Next.js 16 (App Router) + React 19 + TypeScript** (same stack as storefront) | One toolchain, one Tailwind config, one icon library. Ports selected local HTML structures into React/Tailwind without adding their original runtimes. |
| D4 | Unified UI stack | **Tailwind CSS v4 (single `@theme`), shadcn/ui primitives, Lucide icons, Recharts, `motion` (Motion One)** | Nova + chatdeck are already Tailwind v4 + shadcn. One config, one icon set, one chart lib. No Bootstrap, no Preline JS, no second icon library. |
| D5 | Storefront design source | **furni-v1.0.0** (storefront layout seed), Nova shared atoms/type, Chatdeck App Router organization | Latest user correction selects Furni as an actual layout seed; its HTML composition is translated into the single shared stack. Full commerce screens remain later scope. |
| D6 | Dashboard design source | **inapp-v1.0.0 as merchant layout seed** (port to Next + shared UI) | InApp has the right IA (overview, inventory, create-product, reports, sign-in) but is Bootstrap 5 + ApexCharts + static HTML. Its sidebar/toolbar/overview/table structures are now ported without Bootstrap or ApexCharts. |
| D7 | Commerce data | **Medusa v2 is source of truth** for products, prices, inventory, carts, orders, customers | Store API for storefront, Admin API for dashboard. No local product DB. |
| D8 | CMS | **Instatic is optional / deferred** — storefront ships with local JSON content (Nova `src/data/` pattern); Instatic API integration is a post-M5 stretch | Instatic outputs static pages; commerce data must stay in Medusa. Making Instatic a hard dependency would block M1–M5. |
| D9 | Anti-slop mode | **DURING** (confirmed 2026-12-09) — rules applied while building, Delivery Gate before every deliverable | Per anti-slop core: mode resolved before UI work. |
| D10 | Page kind (taste-skill) | Storefront = **`product` / site-kind `other`** (physical product, photographs lead, flat grounds, no shader/scene). Dashboard = **`software`** (its own UI is the subject) | Taste-skill §1: kind decides everything — effects, photos, sections. A shop never gets tech-only treatments. |
| D11 | Store vertical | **Generic, customizable, production-ready template.** Seed vertical: soap brand **“bubbles”**; real media uploaded at end of development, stock/placeholder images during development | One template, many verticals. Seed proves the system; rebrand = new seed + content. |
| D12 | Payments | **Stripe, Moyasar, Apple Pay, Tabby, Tamara, mada, STC Pay, iyzico, PayTR** + built-in **ZATCA e-invoicing** + **15% VAT** (Saudi) | MENA + TR + global coverage. Stripe + manual in M1; others as payment-provider modules in M5 (see §5.1). |
| D13 | i18n / RTL | **Arabic-first, RTL-optimized, fully responsive.** Language follows user's system settings with manual override (ar/en minimum) | `next-intl` (or equivalent), `dir` switching, Arabic content + RTL layout QA in M2–M3. |
| D14 | Dashboard scope | **Industry-standard e-commerce admin** (see §7 M4): overview, orders, products, inventory, customers, discounts, reports, settings | Full merchant surface, not a minimal demo. |

---

## 1. Design skills → enforceable rules

Every UI decision in M2–M5 must pass these. They are not suggestions; they are the acceptance gate.

### 1.1 taste-skill (v2.5.1) — what binds us

- **Kind first.** Storefront is `product/other`: photographs lead (product big, whole, new picture each section, swatch changes the picture), flat grounds, one brand band, no shader/WebGL/scene/loop. Dashboard is `software`: its own UI as live HTML is the subject; no generic dashboard fragments on panels.
- **One section per screen.** Hero alone on first screen; every section 1–2 screens tall at 1440×900; no second heading peeking in. Equal left/right content edges (`.wrap` lines). At 390/768/820/1024 every visual renders; nothing overflows at 320.
- **No caption under any image.** Licence credits in one footer line only. No placeholder/sample text.
- **Hover micro-animations (one motion layer, never stripped):** linked card lifts 2px, photo zooms 1.02–1.03 in frame, buttons step on hover + press on click, underlines draw. Hero enters once on load (`data-enter`); each page carries one dealt moment (two on long pages). No tilt, no carousels, no timed tabs, no scroll-linked motion except a dealt moment in its own section.
- **One system:** one button pair, one card style, one radius scale, one link look; ≤2 boxes deep; one heading scale. Copy: headings name things, buttons are verb + object, ≤2 hero actions, main action word-for-word identical in nav/hero/close/phone bar.
- **Proof only from the brief:** named quote with a face, footnoted figure, real logos with permission. No stat strips, no check-icon lists, no logo walls, no invented reviews/figures.
- **Contacts:** street + district only, no house number/postcode/coordinates/VAT; no real-format phone; `.example` domains.
- **Gate:** `copy-lint` + `consistency` + `check` (1440/1024/820/768/390) + `perf` + `gate.mjs` must end `GATE: PASS` before any page is called done. Lighthouse targets: Performance 95+, Accessibility 95+, SEO 100 (Nova rule).

### 1.2 anti-slop — filter, not style guide

- **Purpose test (R-01/R-05):** every visual technique must have a written reason. No technique without purpose; no purpose without technique. Section order follows the product's story, not the template default (hero → 2 CTAs → screenshot → features → testimonials → FAQ → CTA → footer is banned as a default).
- **Hard bans:** no buzzword copy (`unlock/elevate/empower/delve/seamless/cutting-edge…`), no significance inflation, no evidence-free social proof, no weasel attributions, no emoji in UI, no generic AI icons (sparkle/star/magic as feature icons), no capsule "AI Powered/Beta/New" badges, no eyebrow pill duplicating the headline, no decorative status dots, no colored left stripes without state meaning, no bento grid unless content genuinely varies, no uniform card grids flattening hierarchy, no "Trusted By" logo bar without real logos, no "Most Popular" pricing highlight without a written reason, no 4-column template footer.
- **Liveliness bar:** zero accents is sterile; accent everywhere is slop. Choose 1–2 places where the accent matters. Dials: ENERGY / RHYTHM / MOTION are set per surface in M2 (storefront: ENERGY 2 / RHYTHM 3 / MOTION 2; dashboard: ENERGY 1 / RHYTHM 2 / MOTION 1 — proposed, confirm at approval).
- **Human:** WCAG AA minimums computed, never eyeballed (4.5:1 text, 3:1 large/non-text). Grey-on-grey pairings must run the contrast checker. Keyboard, visible focus, named controls, alt text, one heading level at a time, 44px tap targets on mobile.
- **Delivery Gate** runs before every deliverable in both modes. Mode: **DURING** (confirmed) — rules applied while writing, not audited after.

### 1.3 Nova DESIGN_RULES.md — adopted verbatim where they don't conflict

- Tokens only, never hardcoded colors (`var(--color-brand-primary)`, `text-brand-dark/70`, `border-brand-dark/10`). No dots/indicators, no `animate-pulse`, no fake quotes (dedicated quote block with SVG mark), no ghost buttons with opacity, no dark navy/black section tones (only `page`/`base`/`accent`), no generic 3-column-everywhere, no custom `hover:-translate-y-*` on cards (use `ui-card-interactive` contract).
- Every text via `Text`/`Heading` atoms, every section via `Section` + `Container`, imports via `@components/`/`@utils/`/`@data/` aliases, trailing slash on internal links, mobile-first (`md:` = desktop), no Inter/Roboto/Space Grotesk (Nova self-hosts Outfit/Satoshi/Gambarino), WebP ≤200KB, no stock smiling-people photos.

### 1.4 Conflict resolution

Where taste-skill and Nova differ (e.g. Nova allows more decorative variety; taste-skill caps it), **taste-skill wins** — it is the stricter gate. Where anti-slop and Nova differ (Nova's button text-swap is a signature motion), the motion stays **only** if it passes the purpose test and is written down in M2.

---

## 2. Monorepo & folder structure

```
templates/                              # repo root (this branch)
├── ARCHITECTURE.md                   # this blueprint
├── TEMPLATE_INDEX.md                 # template inventory (read-only reference)
├── _templates/                       # licensed template library (never bulk-read; never committed as app code)
├── apps/
│   ├── backend/                      # Medusa v2 (Node, Postgres)
│   │   ├── src/
│   │   │   ├── api/                  # custom routes: /api/store/* (BFF for secrets), /api/admin/* (dashboard helpers), /api/webhooks/*
│   │   │   ├── workflows/            # custom workflows (discounts, order sync, email triggers)
│   │   │   ├── subscribers/          # event subscribers (order.placed, payment.captured, inventory.updated)
│   │   │   ├── modules/              # custom modules only if needed (e.g. cms-bridge); prefer core modules
│   │   │   ├── jobs/                 # scheduled jobs (reconciliation, cleanup)
│   │   │   ├── scripts/seed.ts       # seed: regions, sales channels, products, variants, inventory, discounts
│   │   │   └── admin/                # Medusa Admin widgets only if needed (dashboard is custom; keep minimal)
│   │   ├── medusa-config.ts
│   │   └── package.json
│   ├── storefront/                   # Next.js 16 — public shop
│   │   ├── app/
│   │   │   ├── (marketing)/          # /, /about, /faq, /contact (Nova registry sections)
│   │   │   ├── (shop)/               # /shop (PLP), /products/[handle] (PDP), /collections/[handle]
│   │   │   ├── (commerce)/           # /cart, /checkout, /order/[id] (confirmation)
│   │   │   ├── (account)/            # /account/* (orders, addresses, profile)
│   │   │   └── api/                  # BFF only where secrets are needed (never expose service keys client-side)
│   │   ├── components/
│   │   │   ├── atoms/                # Button, Heading, Text, Card, Input, Badge (from Nova ui/atoms, ported to React)
│   │   │   ├── layout/               # Section, Container, Grid, Stack (from Nova ui/layout)
│   │   │   ├── molecules/            # Navbar, Footer, Breadcrumbs, Pagination, FilterCard (from Nova ui/molecules)
│   │   │   ├── blocks/               # Hero, FeatureGrid, Testimonial, Faq, Cta (chatdeck Blocks pattern, commerce copy)
│   │   │   └── commerce/             # ProductCard, VariantPicker, CartDrawer, CheckoutSteps, OrderSummary (new)
│   │   ├── lib/
│   │   │   ├── medusa.ts             # @medusajs/js-sdk client (publishable key, region, sales channel)
│   │   │   ├── cart.ts               # cart context + persistence (cookie + Medusa cart id)
│   │   │   └── content.ts            # local JSON content loader (Nova src/data pattern; Instatic adapter later)
│   │   ├── content/                  # JSON content: pages/, sections/, navigation/, global/ (Nova data pattern)
│   │   └── styles/                   # globals.css (Tailwind v4 @theme), fonts.css, motion.css
│   └── dashboard/                    # Next.js 16 — custom admin
│       ├── app/
│       │   ├── (auth)/login/         # Admin JWT login (from InApp signin.html IA)
│       │   ├── (admin)/              # / (overview), /orders, /orders/[id], /products, /products/new, /products/[id], /inventory, /customers, /reports, /settings
│       │   └── api/                  # BFF for admin token handling (httpOnly cookie, never localStorage for prod)
│       ├── components/
│       │   ├── layout/               # Sidebar, Topbar, PageHeader (InApp IA, shadcn rebuild)
│       │   ├── data/                 # DataTable, StatCard, ChartCard, EmptyState, StatusBadge
│       │   └── forms/                # ProductForm, OrderFilters, InventoryAdjust
│       └── lib/
│           ├── medusa-admin.ts       # Admin API client (JWT)
│           └── auth.ts               # session handling
├── packages/
│   ├── ui/                           # shared shadcn primitives + Nova atoms (single source; both apps import from here)
│   │   ├── src/components/ui/        # button, card, dialog, table, chart, form, etc. (shadcn canonical)
│   │   ├── src/components/atoms/     # Nova atoms ported to React
│   │   └── src/styles/               # shared @theme tokens (single Tailwind config)
│   ├── config/                       # shared tsconfig, eslint, tailwind presets, env schema
│   └── medusa-sdk/                   # shared Medusa types + query helpers (store + admin)
├── .env.example                      # all env vars documented (no secrets)
└── pnpm-workspace.yaml
```

**Rules:** `apps/*` never import from `_templates/` at runtime — templates are design references only; code is copied/adapted into `packages/ui` or `apps/*/components` during M2–M4. `_templates/` stays in the repo as the licensed library; app code must not depend on it. One `pnpm-lock.yaml` at root. Turborepo pipelines: `build`, `typecheck`, `lint`, `test` per app.

---

## 3. Template Mix-and-Match Map

Only 3 local templates are selected (within the 2–4 limit). Everything else is rejected with reason — see §3.4. External sources (shadcn, Tailark, Preline, Square UI, Instatic, Medusa) are used as **adapted references**, never installed as conflicting libraries.

### 3.1 Storefront — base: nova-astro-v1.0.0 (design system) + chatdeck-v1.0.0 (Next shell)

| Page / component | Source template + exact file | What is taken | Refactoring to match skills |
|---|---|---|---|
| **Design tokens** (colors, type, spacing, radius, shadows) | `nova-astro-v1.0.0/design/nova.md` + `src/styles/themes.css` + `src/styles/tailwind-theme.css` | Full token set: `surface-*`, `brand-primary #161616`, `brand-accent #b98b6e`, `on-surface #161616`, `on-surface-variant #68635d`, error/success/warning/info containers; Satoshi display/headline/title/body/label scale | Port to Tailwind v4 `@theme` in `packages/ui/src/styles/`. Single source of truth. No hardcoded hex in components. Fonts: self-host Outfit/Satoshi/Gambarino via `fonts.css` (never Google Fonts CDN). |
| **Atoms** (Button, Heading, Text, Card, Input, Label, Badge, Skeleton, Toast) | `nova-astro-v1.0.0/src/components/ui/atoms/*.astro` (esp. `Button.astro`, `Heading.astro`, `Text.astro`, `Card.astro`, `Input.astro`) | API shape + contracts (`ui-button-text-wrap` text-swap, `ui-card-interactive`, `Section`/`Container` discipline) | Port `.astro` → React (`.tsx`) in `packages/ui`. Keep contracts; drop Astro-only props. Button text-swap kept **only** if it passes purpose test (M2 decision, written down). |
| **Layout** (Section, Container, Grid, Stack, RevealGroup) | `nova-astro-v1.0.0/src/components/ui/layout/*.astro` | Section tones (`page`/`base`/`accent` only), container lines, mobile-first grid | Port to React. Enforce taste-skill equal edges + one-section-per-screen. |
| **Molecules** (Navbar, Footer, Breadcrumbs, Pagination, FilterCard, SectionHeader) | `nova-astro-v1.0.0/src/components/ui/molecules/*.astro` + `src/components/ui/patterns/*.astro` | Navbar/Footer/Breadcrumb/Pagination structure; `FilterTabs`, `SearchField`, `SelectDropdown`, `FormField` for PLP filters | Port to React. Navbar: fixed opaque bar, 4–6 one-word nouns, main action word-for-word consistent. Footer: structured around real links (no 4-column template default). |
| **Home hero** | `nova-astro-v1.0.0/src/components/registry/hero/HeroSplitBlock.astro` + `HeroEditorialBlock.astro` (choose one in M3) | Split/editorial composition, `data-enter` entrance | Rebuild as Next server component with real product photography (taste-skill: product big, whole). Copy rewritten plain (anti-slop copywriting). No caption under image. |
| **Home feature / USP sections** | `nova-astro-v1.0.0/src/components/registry/services/FeaturesGridBlock.astro` + `FeaturesOfferCardsBlock.astro` | Grid composition | Rebuild with varied composition (never 3-col-everywhere). No check-icon lists. No bento unless content varies. |
| **Home social proof** | `nova-astro-v1.0.0/src/components/registry/social/TestimonialV2Block.astro` + `about/TestimonialsMarqueeBlock.astro` | Quote block shape | Only with real, named, consented testimonials + faces. Otherwise section is cut (anti-slop R-18). No marquee of fake logos. |
| **Home FAQ / CTA / Footer** | `nova-astro-v1.0.0/src/components/registry/faq/FaqAccordionBlock.astro` + `cta/CtaBlock.astro` + `shell/NovaFooterBlock.astro` | Accordion, CTA band, footer columns | Port to React. FAQ merges into section above if <495px (taste-skill). CTA main action word-for-word identical to nav/hero. |
| **Next.js shell** (layout, providers, `cn` util) | `chatdeck-v1.0.0/app/layout.tsx` + `app/page.tsx` + `lib/utils.ts` + `components.json` + `app/globals.css` | App Router layout, `cn()` (clsx + tailwind-merge), shadcn path aliases, Tailwind v4 import pattern | Use as scaffold reference only. **Do not** copy chatdeck copy, hero video dialog, shimmer buttons, or SaaS sections — they violate taste-skill (effects on `other` kind) and anti-slop (capsule badges, generic icons). |
| **Blocks pattern** (Hero, Feature, Footer, Testimonial, FAQ) | `chatdeck-v1.0.0/components/Blocks/*.tsx` | Component organization pattern (one file per block, `use client` only where needed) | Rebuild each block for commerce (product hero, category features, shop footer). Replace `motion/react` variants with the single motion layer (M2). Replace Lucide default set with purpose-chosen icons (anti-slop R-04). |
| **shadcn primitives** (dialog, sheet, table, form, chart, etc.) | `nova-astro-v1.0.0/src/components/ui/*.tsx` (46 files: `button`, `card`, `dialog`, `table`, `chart`, `form`, `sidebar`, etc.) + `chatdeck-v1.0.0/components/ui/*.tsx` | Canonical shadcn API | Unify in `packages/ui` from **shadcn-ui/ui** upstream. Nova's copies are the reference; chatdeck's are a subset. One `components.json`, one `cn` util. |
| **PLP** (`/shop`, `/collections/[handle]`) | **New** (no local template has a modern PLP) — atoms from Nova + `FilterTabs`/`SearchField`/`SelectDropdown` + shadcn `table`/`pagination` | Filter/sort/search patterns | Build fresh: server-rendered product grid from Medusa Store API, URL-driven filters, `ProductCard` (new). Tailark blocks consulted for card composition only (adapted, not installed). |
| **PDP** (`/products/[handle]`) | **New** — `HeroSplitBlock` composition + `ImageLightbox` + `Breadcrumbs` from Nova molecules | Gallery/lightbox/breadcrumb patterns | Build fresh: Medusa product + variants + inventory, swatch changes picture, no fact twice, different picture each section (taste-skill Product). |
| **Cart** (`/cart` + drawer) | **New** — shadcn `sheet`/`dialog` + Nova `Card`/`Button` | Drawer/sheet pattern | Build fresh on Medusa Cart API. No Bootstrap cart markup ported. |
| **Checkout** (`/checkout`) | **New** — Preline checkout/form patterns as reference only + Nova `FormField`/`FormStatus`/`ToastFeedback` | Multi-step form IA, inline errors under fields | Build fresh on Medusa Checkout (shipping → payment → review). Preline JS is **not** installed; patterns are adapted to React. Stripe Elements for payment. |
| **Account** (`/account/*`) | **New** — Nova `ContactForm`/`FormField` patterns + shadcn `form`/`tabs` | Form/table patterns | Build fresh on Medusa Customer API (orders, addresses, profile). |
| **Content/JSON pattern** | `nova-astro-v1.0.0/src/data/pages/*.json` + `src/data/sections/*.json` + `src/data/navigation/*.json` + `src/data/global/*.json` | Page/section/navigation/global JSON split | Mirror in `apps/storefront/content/`. Medusa owns commerce data; JSON owns marketing copy. Instatic adapter (M5 stretch) reads/writes the same shape. |

### 3.2 Dashboard — base: inapp-v1.0.0 IA (rebuild in Next + shadcn + Recharts)

| Page / component | Source template + exact file | What is taken | Refactoring to match skills |
|---|---|---|---|
| **Overview** (`/`) | `inapp-v1.0.0/src/index.html` | IA: 4 stat cards (revenue, orders, products, low stock) + sales chart + recent orders table | Rebuild: shadcn `card` + `table` + Recharts `chart.tsx` (from Nova ui). Data from Medusa Admin API. No Bootstrap classes. |
| **Orders** (`/orders`, `/orders/[id]`) | `inapp-v1.0.0/src/index.html` (orders table pattern) | Table + status IA | Rebuild: shadcn `table` + `badge` (status) + `dialog` (detail). Filters via URL. |
| **Products** (`/products`) | `inapp-v1.0.0/src/inventory.html` | IA: product table with stock/status columns | Rebuild: shadcn `table` + `pagination` + `input` search. Data from Admin API. |
| **Create/Edit product** (`/products/new`, `/products/[id]`) | `inapp-v1.0.0/src/create-product.html` | IA: product form fields (title, price, stock, images) | Rebuild: shadcn `form` + `input`/`textarea`/`select`. Submit via Admin API workflows. |
| **Inventory** (`/inventory`) | `inapp-v1.0.0/src/inventory.html` | IA: stock levels, low-stock flags | Rebuild: shadcn `table` + `badge`. Adjust via Admin API. |
| **Reports / Analytics** (`/reports`) | `inapp-v1.0.0/src/reports.html` (Total Revenue $45,231, Products Sold, Low Stock, Out of Stock, Sales Overview, Top Products) | IA: KPI cards + sales overview chart + top products | Rebuild: shadcn `card` + Recharts (Nova `chart.tsx`). **Numbers are live from Medusa, never hardcoded.** ApexCharts is **not** installed. |
| **Auth** (`/login`) | `inapp-v1.0.0/src/signin.html` (+ `signup.html` for reference) | IA: centered sign-in card | Rebuild: shadcn `card` + `form`. Admin JWT → httpOnly cookie via BFF. No Bootstrap. |
| **Layout** (sidebar, topbar) | `inapp-v1.0.0/src/assets/js/sidebar.js` + `src/assets/scss/_variables.scss` (IA only) | Sidebar nav IA | Rebuild: shadcn `sidebar` + `sheet` (mobile). One icon set (Lucide). |
| **Charts** | `inapp-v1.0.0/src/assets/js/chart.js` (ApexCharts) — **reference only** | Chart intent (sales overview) | **Do not install ApexCharts.** Use Recharts (already in Nova deps: `recharts ^3.8.0` + `chart.tsx`). |

### 3.3 External component sources — how each is used (adapt, never install conflicting libs)

| Source | Use | Explicitly NOT used |
|---|---|---|
| **shadcn-ui/ui** | Canonical primitives for `packages/ui`. Both Nova and chatdeck are already shadcn-based, so this is the unification target. | — |
| **tailark/blocks** | Commerce block compositions (product cards, category tiles, checkout summaries) consulted during M3. Adapted into `apps/storefront/components/commerce/`. | Not installed as a package; no second design system. |
| **htmlstreamofficial/preline** | Checkout multi-step + form validation patterns consulted during M3/M5. | Preline JS/CSS **not** installed. Patterns rewritten in React + shadcn form. |
| **zerostaticthemes/square-ui** | Visual reference for square/rectangular geometry if needed in M2. | Not installed. Geometry decision (square vs rounded) is made once in M2 and written down. |
| **CoreBunch/Instatic** | Optional CMS for marketing content (post-M5). Storefront content is accessed through an adapter; Instatic compatibility requires a later API/schema review. | Not a runtime dependency for M1–M5. No static-export pipeline in scope. |
| **medusajs/medusa** | Backend engine (v2). Store + Admin APIs. | Medusa Admin (built-in) is **not** the dashboard; custom dashboard is the deliverable. Medusa Admin may be kept as fallback during development only. |

### 3.4 Rejected local templates (with reason)

| Template | Why rejected as code source |
|---|---|
| `furni-v1.0.0`, `aranoz-master`, `Electro-Bootstrap-v1.0.0`, `coffee1-v1.0.0`, `famms-v1.0.0` (Bootstrap e-commerce) | Bootstrap + jQuery static HTML. Porting would import Bootstrap, break the single Tailwind config, and require a full rewrite anyway. IA inspiration only (cart/checkout steps); no code ported. |
| `material-tailwind-dashboard-react-v1.0.0` (React 18, Tailwind 3.3) | Outdated vs unified React 19 + Tailwind v4. Would create a second Tailwind config and React version conflict. |
| `windmill-dashboard` (Tailwind 1.4, static HTML) | Ancient Tailwind; static HTML; no React. IA reference at most. |
| `v-dashboard` (Vue 3, Tailwind 2.2) | Vue conflicts with Next/React stack. Rejected. |
| `small-apps`, `mac-v1.0.0`, `ai-*-landing-page-v1`, `fintech-*/treasury-*` landing pages | Marketing landing pages, not commerce. No PLP/PDP/cart/checkout. Rejected. |
| `nova-astro-v1.0.0` **as Astro app** | Astro is static-first; commerce needs dynamic cart/checkout/account. Nova is used as **design system + section library**, ported to Next/React — not run as Astro. |

---

## 4. Unified stack normalization

One stack, no conflicts. This table is the contract for M2.

| Concern | Single choice | Source / version | Banned alternatives |
|---|---|---|---|
| Framework (both frontends) | Next.js 16 App Router, React 19, TypeScript 5 | chatdeck `package.json` (`next ^16.2.11`, `react 19.2.4`) | Astro (Nova runtime), Vue, static HTML |
| Styling | Tailwind CSS v4, single `@theme` in `packages/ui` | Nova `tailwind-theme.css` + chatdeck `globals.css` pattern | Bootstrap, Tailwind 1/2/3 configs, Preline CSS |
| Primitives | shadcn/ui (canonical, `components.json` at root) | shadcn-ui/ui upstream; Nova `src/components/ui/*.tsx` as reference | Material UI, MUI, custom one-off components |
| Icons | **Lucide** (`lucide-react`) — one set, purpose-chosen per icon (anti-slop R-04) | chatdeck deps (`lucide-react ^0.553.0`) | Phosphor (Nova), Tabler, Bootstrap Icons, emoji as icons |
| Motion | `motion` (Motion One) — one motion layer; hero `data-enter` + dealt moments only | chatdeck (`motion ^12.23.24`); Nova `motion.css` contract | framer-motion (Nova dep — **not** installed in Next apps; `motion` is its successor), GSAP, CSS-only one-offs |
| Charts (dashboard) | **Recharts** (`recharts ^3.8.0`) + Nova `chart.tsx` | Nova `package.json` | ApexCharts (InApp), Chart.js |
| Data fetching (storefront) | `@medusajs/js-sdk` (Store API) + Next server components; client islands use TanStack Query (single query/cache approach) | Medusa docs | Custom fetch wrappers per component, GraphQL |
| Data fetching (dashboard) | `@medusajs/js-sdk` (Admin API) + same query lib as storefront | Medusa docs | Separate fetch stack |
| State (cart/session) | React Context + cookie persistence (Medusa cart id); Zustand only if M3 proves context insufficient (decision written down) | — | Redux, global stores without reason |
| Forms | shadcn `form` + `react-hook-form` + `zod` (Nova already uses `zod ^4.4.2`) | Nova deps | Preline forms, uncontrolled one-offs |
| Fonts | Self-hosted Outfit / Satoshi / Gambarino (`fonts.css`, WOFF2) | Nova `fonts.css` | Google Fonts CDN, Inter/Roboto/Space Grotesk |
| Images | WebP ≤200KB, `SmartImage` atom (Nova), real product photography | Nova `SmartImage.astro` + taste-skill photos rules | Stock smiling-people, mood stock, drawings for products |
| Package manager | pnpm (workspaces) + Turborepo | — | npm/yarn mixed, multiple lockfiles |
| Node | 22 LTS (verified: `v22.22.3` in sandbox) | — | — |

**Dependency rule:** `packages/ui` owns all UI deps. `apps/storefront` and `apps/dashboard` depend on `packages/ui` and `packages/medusa-sdk` only — they never depend on each other or on `_templates/`.

---

## 5. Medusa Integration Plan

### 5.1 Backend (`apps/backend`) — Medusa v2

**Core modules enabled (no custom modules unless listed):**

| Module | Purpose in this platform |
|---|---|
| `product` | Products, variants, options, collections, categories, tags |
| `pricing` | Price lists, sales-channel pricing |
| `sales-channel` | Storefront channel (publishable key) + dashboard channel |
| `inventory` | Stock levels, locations, reservations |
| `cart` | Carts, line items, shipping methods, discounts |
| Core cart/order/payment workflows | Shipping/payment selection and cart completion (not a separate checkout module) |
| `payment` | **Stripe** (card + Apple Pay via Stripe) + **manual** (dev) in M1; **Moyasar, Tabby, Tamara, mada, STC Pay, iyzico, PayTR** as payment-provider modules in M5 (see §5.1.1); payment collections |
| `fulfillment` | Shipping options, fulfillment sets, claims/exchanges (basic) |
| `order` | Orders, fulfillments, captures, refunds |
| `customer` | Customers, addresses, customer groups |
| `auth` | Customer + admin (user) authentication |
| `file` | Product/order images (S3-compatible in prod; local in dev) |
| `promotion` | Discount codes, campaigns |
| `region` / `tax` | Regions, tax rates, shipping zones |
| `notification` | Order confirmation / shipping emails (Resend or SMTP; provider chosen in M5) |

**Database:** Postgres (dev: Docker Compose or local; prod: managed Postgres). Medusa migrations run on deploy. No custom DB for commerce data.

**Seed (`src/scripts/seed.ts`):** regions **Saudi Arabia (SAR, 15% VAT) + Turkey (TRY) + US (USD)** (see §5.1.1), sales channel + publishable API key, 1–2 stock locations, shipping options, **12–20 “bubbles” soap products** across 3–4 collections with variants (bilingual titles/descriptions ar/en), inventory, 1 discount code (e.g. `WELCOME10`), 1 admin user, 1 test customer. Seed is safe for serial development reruns via `pnpm --filter @bubbles/backend seed`; credentials are separately provisioned with `pnpm dev:accounts`. Concurrent seeding and merchant imports are out of scope.

#### 5.1.1 Payments, VAT & ZATCA (approved 2026-12-09)

| Provider / feature | Medusa integration | Milestone |
|---|---|---|
| **Stripe** (cards) | `@medusajs/payment-stripe` (official) | M1 conditional configuration; sandbox validation in M5 |
| **Apple Pay** | Via Stripe (Apple Pay domain verification + Stripe Elements); native Apple Pay provider only if Stripe path is insufficient | M5 |
| **Moyasar** (SA cards + mada + STC Pay + Apple Pay) | Select a verified maintained Medusa adapter or implement a custom provider after reviewing current Moyasar APIs and merchant eligibility; methods subject to gateway support | M5 |
| **Tabby** (BNPL) | Tabby payment module (checkout + webhook) | M5 |
| **Tamara** (BNPL) | Tamara payment module (checkout + webhook) | M5 |
| **mada** | Via Moyasar (primary) or Stripe (mada via Stripe where supported) | M5 |
| **STC Pay** | Via Moyasar | M5 |
| **iyzico** (TR) | iyzico payment module | M5 |
| **PayTR** (TR) | PayTR payment module | M5 |
| **Manual / PPR** | Built-in manual provider for dev/test | M1 |
| **15% VAT (Saudi)** | Tax region `SA` with 15% tax rate; tax-inclusive pricing option per region | M1 (seed) |
| **ZATCA e-invoicing** | Custom module `zatca` (invoicing + QR code + clearance/reporting workflow) + `order.placed` subscriber → generate e-invoice; stored as order metadata + PDF | M5 (M1: persistence scaffold; no order event wiring) |

**M1 implemented:** manual-provider development flow; conditional Stripe registration (not exercised without credentials); SA/TR/US demo regions with opt-in Saudi VAT; migrated ZATCA persistence scaffold (no invoice generation or clearance). Other providers are planned, not implemented. No provider keys are committed.

### 5.8 Internationalization & RTL (approved 2026-12-09)

- **Locales:** `ar` + `en` minimum; system-language detection via `Accept-Language` / `navigator.language` with manual override (cookie + `?lang=`). Locale prefix routing (`/ar/*`, `/en/*`) or cookie-based — decided in M2, written down.
- **RTL:** `dir="rtl"` for `ar`, `dir="ltr"` for `en` on `<html>`; logical CSS properties (`ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`) everywhere; Tailwind v4 logical utilities; no physical `left/right` in components. RTL QA at 390/768/1024/1440 in every gate.
- **Content:** All storefront copy exists in `ar` + `en` (JSON content + Medusa bilingual product titles/descriptions). Dashboard ships `ar` + `en` (admin UI translated; product data stays as stored).
- **Fonts:** Arabic-capable self-hosted fonts (e.g. IBM Plex Sans Arabic / Tajawal / Cairo via `fonts.css`, WOFF2) alongside Outfit/Satoshi for Latin. No Google Fonts CDN.
- **Numbers/dates/currency:** `Intl.NumberFormat` / `Intl.DateTimeFormat` per locale; SAR/TRY/USD formatting; Arabic-Indic numerals where locale requires.
- **Backend:** Medusa product `title`/`description` hold the primary (Arabic) copy; English in `metadata` (`title_en`, `description_en`) or Medusa translations where available. Storefront resolves per locale.

### 5.2 Custom API routes (`apps/backend/src/api/`)

Keep custom routes minimal — Medusa Store/Admin APIs cover the core commerce operations. Only these are planned:

| Route | Purpose | Auth |
|---|---|---|
| `POST /hooks/payment/[provider]` (Medusa native) | Stripe webhook → Medusa payment events (idempotent, signature-verified) | Stripe signature |
| `GET /api/store/cms/*` (optional, M5 stretch) | Instatic content bridge (if Instatic adopted) | Publishable key |
| `POST /api/admin/dashboard/*` (only if Admin API lacks a query) | Dashboard aggregations (revenue, top products) — prefer Admin API + bounded server aggregation first | Admin JWT |

**No BFF proxy for Store API** — storefront calls Medusa Store API directly with the publishable key. BFF (`apps/storefront/app/api/`) exists only for secrets (e.g. Stripe client-secret creation if not covered by Medusa, email triggers).

### 5.3 Custom workflows & subscribers

| Workflow / subscriber | Trigger | Purpose |
|---|---|---|
| `create-cart-with-items` (use core if sufficient) | Storefront add-to-cart | Only customize if core cart flow needs discount auto-apply or inventory guard |
| `sync-order-to-dashboard-cache` (optional) | `order.placed` | Only if dashboard needs denormalized search; prefer live Admin API first |
| `send-order-confirmation` | `order.placed` | Email via notification module |
| `send-shipping-notification` | `shipment.created` | Email via notification module |
| `reconcile-inventory` (job) | Scheduled (daily) | Flag low/out-of-stock for dashboard reports |

**Rule:** Prefer core workflows. Custom workflows need a written reason (anti-slop purpose test applied to backend too).

### 5.4 Storefront integration (`apps/storefront`)

- **Client:** `@medusajs/js-sdk` — `createMedusa({ baseUrl: MEDUSA_BACKEND_URL, publishableKey: NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY })` in `lib/medusa.ts`.
- **Region & sales channel:** resolved server-side per request (cookie or default region); passed to all Store API calls.
- **Cart:** Medusa cart id in httpOnly cookie; cart context provides add/update/remove; drawer + `/cart` page both read the same cart.
- **Auth (customers):** Medusa Customer auth (email/password + JWT). JWT in httpOnly cookie via BFF; `/account/*` guarded server-side.
- **Checkout:** Medusa Checkout flow (shipping → payment → place order). Stripe Elements for card entry; client secret from Medusa payment collection. No card data touches our servers.
- **Rendering:** PLP/PDP/collections are server-rendered (SEO + speed); cart/checkout/account are client islands with server guards. No static export (commerce is dynamic).
- **SEO:** per-product metadata (title, description, OG images) from Medusa; sitemap from product handles.

### 5.5 Dashboard integration (`apps/dashboard`)

- **Client:** `@medusajs/js-sdk` Admin API — `createMedusa({ baseUrl, auth: { type: 'jwt' } })` in `lib/medusa-admin.ts`.
- **Auth (admins):** `POST /auth/user/emailpass` (email/password) → JWT → httpOnly cookie via BFF (`app/api/auth/*`). All `(admin)/*` routes guarded server-side; unauthenticated → `/login`. No JWT in `localStorage` in production.
- **Data:** live Admin API queries (orders, products, inventory, customers). Reports use bounded server-side Admin API queries/aggregation with explicit date ranges; avoid downloading the entire order history into the browser.
- **Mutations:** product create/update, order fulfill/capture/refund, inventory adjust — all via Admin API workflows. Optimistic UI with rollback on failure; errors shown inline under fields (taste-skill form rule).
- **Medusa Admin (built-in):** kept available during development as fallback/debug, but the custom dashboard is the deliverable. No Admin widgets unless a gap is proven.

### 5.6 Environment variables (`.env.example` at root)

```
# Backend
DATABASE_URL=postgres://...
ADMIN_CORS=http://localhost:3001
STORE_CORS=http://localhost:3000
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
# Storefront
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_...
NEXT_PUBLIC_MEDUSA_DEFAULT_REGION_ID=reg_...
# Dashboard
MEDUSA_BACKEND_URL=http://localhost:9000
# (admin JWT never NEXT_PUBLIC — BFF-only)
```

### 5.7 Webhooks & E2E (M5)

Stripe webhooks (payment success/failure), Medusa order events (confirmation/shipping emails), inventory sync. E2E: Playwright (or equivalent) covering browse → cart → checkout (test card) → order confirmation → dashboard order view. No E2E in M1–M4 beyond smoke checks.

---

## 6. CMS plan (Instatic — deferred, designed-for)

- **Decision:** Instatic is **not** in M1–M5 critical path. Storefront marketing content ships as local JSON (`apps/storefront/content/`, Nova `src/data/` pattern) so M3 is unblocked.
- **Design-for:** JSON shape mirrors Nova `pages/sections/navigation/global` split, which maps cleanly to Instatic collections. `lib/content.ts` is the single loader — a later Instatic integration can replace the loader contract; schema mapping, authentication and publishing still require implementation.
- **If adopted (post-M5):** Instatic owns marketing/editorial pages only. Medusa remains source of truth for products/prices/orders. No product data in Instatic. Static export from Instatic is out of scope for the shop (shop is dynamic).

---

## 7. Phased Implementation Checklist

One milestone per session after approval. After each: verify builds/types, update this checklist, pause for review. **No milestone starts until the previous is approved.**

### Milestone 1 — Medusa backend + seed data

- [x] 1.1 pnpm/Turbo workspace, pinned Medusa backend manually scaffolded from upstream patterns, embedded PostgreSQL helper and Docker alternative, environment template.
- [x] 1.2 Required environment/CORS configuration, built-in local file/manual fulfillment defaults, development notification sink, conditional official Stripe provider registration, ZATCA persistence module/migration.
- [x] 1.3 Serial-rerunnable seed: SA/TR/US demo markets, opt-in 15% Saudi VAT, channel/key links, warehouse, shipping, 12 bilingual bubbles soaps / 24 variants / three collections, inventory, WELCOME10; separate random local admin/customer provisioning.
- [x] 1.4 Verified fresh migrations + two seed runs; read-only duplicate audit; live Store/Admin API smoke tests, cart/stock/shipping/VAT/promotion/auth; typecheck + backend build.
- **Exit:** Implemented and locally verified; awaiting user review. Orders endpoint returns an empty list intentionally—no fabricated sales. Stripe sandbox, other gateways, real notification delivery, complete checkout and compliant ZATCA invoicing remain M5 work, not claimed as verified.

### Milestone 2 — Unified UI design system / tokens

- [x] 2.1 Create `packages/ui` + `packages/config` (Tailwind v4 `@theme` from Nova tokens, shadcn `components.json`, `cn` util, Lucide, Recharts, `motion`)
- [x] 2.2 Port Nova atoms/layout/molecules to React (Button, Heading, Text, Card, Section, Container, Navbar, Footer, Breadcrumbs, Pagination) + shadcn primitives
- [x] 2.3 Set dials + write `DESIGN.md` (ENERGY/RHYTHM/MOTION per surface, accent placement, square-vs-rounded geometry, button text-swap decision — all with written reasons)
- [ ] 2.4 Verify: Storybook or `/dev/components` preview renders atoms in both apps; contrast checker passes AA; `typecheck` + `build` pass in `packages/ui` + both apps (empty shells)
- **Exit — NOT YET ACCEPTED:** shared theme/components and both locale-aware previews are implemented; typecheck/build, palette contrast and interaction tests pass. `DESIGN.md` awaits review and taste-skill gate remains OPEN (61 findings, no waivers). See `docs/M2-VERIFICATION.md` and the full gate report. Do not start M3.

### Milestone 3 — Storefront core flows

**Scoped continuation:** live Furni browsing now includes URL search/filter/sort/pagination, dedicated collection/product routes and inventory-aware variants/quantities. See `docs/STOREFRONT-BROWSING.md`. Checklist items below remain unchecked where their full acceptance (including accounts, drawer/gallery and visual gate) is not met.

- [ ] 3.1 Wire `lib/medusa.ts` (Store API client, region/sales-channel resolution) + cart context (cookie persistence)
- [ ] 3.2 Marketing: Home (hero + features + social proof + FAQ + CTA), About, FAQ, Contact (Nova registry sections, commerce copy, real photography)
- [ ] 3.3 Shop: PLP (`/shop`, `/collections/[handle]`) with URL filters/sort/search + PDP (`/products/[handle]`) with variants/gallery/inventory
- [ ] 3.4 Cart: drawer + `/cart` page (add/update/remove, discount codes, totals from Medusa)
- [ ] 3.5 Account: `/account/*` (login/register, orders, addresses, profile) on Medusa Customer API
- [ ] 3.6 Verify: browse → cart → account flows work against M1 backend; taste-skill gate (`copy-lint`, `consistency`, `check` at 1440/1024/820/768/390, `perf`) passes on Home/PLP/PDP; `typecheck` + `build` pass
- **Exit:** Shopper can browse, search/filter, view PDP, manage cart, and use account — all live from Medusa. Gate passes.

### Milestone 4 — Custom Admin Dashboard (industry-standard scope)

**In progress:** authenticated staff access and live product list/create/basic-info edit/publish/unpublish/remove are implemented. See `docs/MERCHANT-PRODUCTS.md`. The variant/stock continuation adds simple existing-currency prices, SKU edits, draft variant/value creation/removal and per-location stock counts; see `docs/MERCHANT-VARIANTS-STOCK.md` for concurrency and advanced-pricing limits. Media upload/order/thumbnail/detach is connected; see `docs/MERCHANT-MEDIA.md`. Simple code-based/automatic percentage offers are connected via `/[locale]/discounts`; see `docs/MERCHANT-OFFERS.md`. Advanced promotions and operational order/customer areas remain incomplete.

- [ ] 4.1 Wire `lib/medusa-admin.ts` + BFF auth (Admin JWT → httpOnly cookie) + `(auth)/login` + route guards; ar/en + RTL
- [ ] 4.2 Layout (sidebar/topbar) + Overview (`/`) with live KPIs + sales chart (Recharts)
- [ ] 4.3 Orders (`/orders`, `/orders/[id]`: view, fulfill, capture, refund, timeline) + Products (`/products`, `/products/new`, `/products/[id]`) + Inventory (`/inventory`: adjust, low-stock flags)
- [ ] 4.4 Customers (`/customers`, `/customers/[id]`) + Discounts (`/discounts`) + Reports (`/reports`: revenue, top products, low/out-of-stock — no hardcoded numbers)
- [ ] 4.5 Settings (`/settings`: regions, shipping, payments incl. Moyasar/Tabby/Tamara/iyzico/PayTR status, ZATCA e-invoicing status) + ZATCA invoices (`/invoices`)
- [ ] 4.6 Verify: admin can log in, view/fulfill orders, CRUD products, adjust inventory, manage customers/discounts, see live reports; `typecheck` + `build` pass
- **Exit:** Merchant can run the shop from the custom dashboard. No Bootstrap/ApexCharts code in the repo.

### Milestone 5 — Checkout, webhooks, E2E verification

- [ ] 5.1 Checkout (`/checkout`): shipping → payment (Stripe Elements) → place order → confirmation (`/order/[id]`)
- [ ] 5.2 Webhooks (`/hooks/payment/[provider]` (native Medusa route)) + subscribers (order confirmation, shipping emails) + inventory reconciliation job
- [ ] 5.3 E2E (Playwright): browse → cart → checkout (test card) → confirmation → dashboard order view; webhook idempotency test
- [ ] 5.4 Final gate: taste-skill `gate.mjs` PASS on all public pages; anti-slop Delivery Gate; Lighthouse 95+/95+/100; `typecheck` + `build` + `test` pass across monorepo
- **Exit:** End-to-end purchase works with real payments (test mode), emails send, dashboard reflects orders. Production release additionally requires provider sandbox validation, legal/tax review, deployment hardening and operational sign-off.

**Post-M5 stretch (not in M1–M5):** Instatic CMS integration, Medusa Admin widgets, multi-region pricing, advanced promotions, mobile app.

---

## 8. Risks, alternatives & open questions

### Risks

| Risk | Mitigation |
|---|---|
| Nova is Astro; porting atoms to React is real work (not copy-paste) | M2 is scoped to atoms/layout only; registry sections are rebuilt, not ported file-by-file. Budget M2 accordingly. |
| Chatdeck is a SaaS landing page, not a shop — its visual language must not leak into the storefront | Chatdeck is scaffold-only. M2 `DESIGN.md` + taste-skill gate block SaaS patterns (video dialogs, shimmer, capsule badges). |
| InApp is Bootstrap — IA porting can accidentally carry Bootstrap habits | M4 rebuilds from shadcn primitives; no Bootstrap classes allowed (lint rule in M2). |
| Medusa v2 + Next 16 version drift | Pin versions in M1; verify `create-medusa-app` + `next@16` compatibility before M3. |
| Photography: taste-skill demands real product photos; seed products need images | M1 seed marks products as demo/media_pending; stock/placeholders are allowed through development. Final media replacement is a release gate. No stock smiling-people. |

### Alternatives considered

- **Astro storefront (Nova runtime):** rejected — dynamic cart/checkout/account fight Astro's static model; Next gives server components + client islands in one app.
- **Medusa Admin as the dashboard:** rejected — brief requires a custom dashboard. Medusa Admin kept as dev fallback only.
- **Bootstrap storefront (Furni/Aranoz port):** rejected — second CSS framework, jQuery, full rewrite cost, violates single-Tailwind rule.
- **Instatic as M1 dependency:** rejected — blocks commerce critical path; deferred to post-M5 with JSON-shaped content ready for it.

### User decisions and deployment defaults (2026-12-09)

1. **Anti-slop mode:** ✅ **DURING** — rules applied while building.
2. **Storefront vertical:** ✅ Generic customizable template; seed = **“bubbles” soap**; media at end of development (stock/placeholders during dev).
3. **Payments:** ✅ **Stripe, Moyasar, Apple Pay, Tabby, Tamara, mada, STC Pay, iyzico, PayTR** + **ZATCA e-invoicing** + **15% VAT**. M1: Stripe + manual; M5: full provider set.
4. **Regions/currency:** **Proposed seed defaults:** Saudi Arabia (SAR, optional 15% VAT) + Turkey (TRY) + US (USD). These were not explicitly selected by the user; currency, tax inclusivity and legal entity remain deployment configuration.
5. **Dashboard scope:** ✅ **Industry-standard** (orders, products, inventory, customers, discounts, reports, settings, ZATCA invoices).
6. **i18n/RTL:** ✅ **Arabic content and RTL-optimized**, fully responsive, language from system settings with manual override.

---

## 9. White-label & license compliance

- **Basis:** Commercial & White-Label License Agreement (Themewagon → Webkmt, 2026-12-06): unlimited commercial/client deployment, heavy modification, rebrand, and AI-agent refactoring are permitted. The agreement overrides any README/LICENSE/branding inside the delivered archives.
- **Actions (M2):** Remove/replace all Themewagon/WebScale branding, logos, metadata, copyright headers, and attribution links in ported code. Delete/replace original `LICENSE`/`README` files in copied sources. Present finished work under Webkmt/client brand. Licence credits for third-party photos go in one footer line (taste-skill rule 1).
- **Restriction honored:** Raw or lightly modified templates are never redistributed as standalone themes/kits. Only customized derivative applications are built and shipped.
- **External repos:** shadcn/ui, Tailark, Preline, Square UI, Instatic, Medusa are used under their own licenses (MIT/Apache as applicable); adapted code carries its license header where required. No license text is removed from upstream-derived files.

---

## Appendix A — Selected template files (audit trail)

**nova-astro-v1.0.0 (primary storefront design system):**
`design/nova.md`, `DESIGN_RULES.md`, `PRODUCT.md`, `src/styles/themes.css`, `src/styles/tailwind-theme.css`, `src/styles/fonts.css`, `src/styles/motion.css`, `src/components/ui/atoms/Button.astro`, `Heading.astro`, `Text.astro`, `Card.astro`, `Input.astro`, `src/components/ui/layout/Section.astro`, `Container.astro`, `Grid.astro`, `src/components/ui/molecules/Navbar.astro`, `Footer.astro`, `Breadcrumbs.astro`, `Pagination.astro`, `src/components/ui/patterns/FilterTabs.astro`, `SearchField.astro`, `SelectDropdown.astro`, `src/components/registry/hero/HeroSplitBlock.astro`, `HeroEditorialBlock.astro`, `src/components/registry/services/FeaturesGridBlock.astro`, `FeaturesOfferCardsBlock.astro`, `src/components/registry/social/TestimonialV2Block.astro`, `src/components/registry/faq/FaqAccordionBlock.astro`, `src/components/registry/cta/CtaBlock.astro`, `src/components/registry/shell/NovaFooterBlock.astro`, `src/components/ui/*.tsx` (shadcn primitives), `src/data/pages/*.json`, `src/data/sections/*.json`, `src/data/navigation/*.json`, `src/data/global/*.json`, `package.json` (deps reference).

**chatdeck-v1.0.0 (Next scaffold + Blocks pattern):**
`app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `lib/utils.ts`, `components.json`, `components/Blocks/Hero.tsx`, `FeatureSection.tsx`, `Footer.tsx`, `TestimonialSection.tsx`, `components/navbar.tsx`, `components/ui/*.tsx`, `package.json`, `next.config.ts`, `tsconfig.json`.

**inapp-v1.0.0 (dashboard IA only):**
`src/index.html`, `src/inventory.html`, `src/create-product.html`, `src/reports.html`, `src/signin.html`, `src/signup.html`, `src/assets/js/sidebar.js`, `src/assets/js/chart.js` (reference only — ApexCharts not installed), `package.json` (deps reference — Bootstrap/ApexCharts not installed).

## Appendix B — Design-skill sources read

- `Leonxlnx/taste-skill` v2.5.1: `skills/taste-skill/SKILL.md` + `references/system.md`, `sections.md`, `layout-v4.md`, `copy.md`, `motion.md`, `gate.md` (house rules, kind table, section plans, checklist, gate).
- `miqdadbadjuber/anti-slop` v4.1.0: `antislop.md` (core filter, purpose test, liveliness bar, Delivery Gate, Two Usage Modes) + `skills/antislop/SKILL.md`, `skills/antislop-ui/SKILL.md`, `skills/antislop-copywriting/SKILL.md`, `skills/antislop-human/SKILL.md`, `rules/antislop.md`.
- Nova `DESIGN_RULES.md` + `design/nova.md` (tokens, atoms, contracts) — see Appendix A.

---

*Phase 1 approved. Milestone 1 implemented and locally verified. Milestone 2 previews implemented; visual-gate acceptance remains open. Full Milestone 3 is not completed; the later user-requested Furni correction includes a scoped subset of storefront commerce flows.*

## Release-critical scope clarifications

- **ZATCA:** built-in invoice domain, immutable invoice snapshots, VAT breakdown, credit/debit notes, sequential numbering, QR, signed XML and secure certificate/key handling. Phase 2 clearance/reporting must handle retries, idempotency, authority responses and audit retention. Never label a scaffold compliant. Sandbox onboarding and qualified Saudi tax/legal review are release blockers. Invoice identity fields required by law are not subject to marketing contact-copy restrictions.
- **Gateways:** validate each provider's current API, country/currency support and merchant eligibility before selecting a maintained module or implementing a Medusa payment provider. No assumed community module availability. Apple Pay, mada and STC Pay are methods offered through eligible gateways; domain registration/certificates may be required. Credentials must be supplied through deployment secrets. Each enabled integration needs authorize/capture/cancel/refund, signed webhooks, replay protection and reconciliation tests.
- **Tax:** 15% VAT is a configurable Saudi option, not a global rate. Tax-inclusive/exclusive pricing, shipping tax, exemptions, rounding and refund adjustments must be explicit and tested. Other markets require configured local rules; no inferred tax compliance.
- **Localization:** manual locale choice overrides the browser's system preferences, then supported `Accept-Language`, then configured fallback. Translate validation, transactional emails, invoices and metadata as well as visible UI. Keep SKUs, emails and payment references directionally isolated in RTL. Test both languages on mobile and desktop.
- **Media:** stock and placeholders explicitly allowed during development; final media replacement is a release checklist item, not an M3 blocker. No fabricated reviews, medical soap claims or certifications.
- **Operations:** production uses durable Postgres, Redis-backed events/locks/workflows as appropriate, object storage, TLS, least privilege, backups/restore tests, monitoring, error tracking, rate limiting, audit logs and CI tests. In-memory/local development providers are not production infrastructure.
- **Dashboard baseline:** roles/permissions enforced server-side; catalog variants/options/collections/categories/media, customers, order/payment/refund/return/fulfillment flows, stock locations, promotions, shipping/regions/taxes, invoice status and settings. Bulk/destructive actions require permissions and confirmation; reports use server-side bounded queries, not unbounded client-side aggregation.

## Milestone 1 execution ledger

**Implemented and locally verified; awaiting review before Milestone 2.**

- Medusa 2.23.2, Node 22, pnpm 10.28.2, Turbo; one lockfile. No UI code or runtime imports from templates.
- npm-distributed embedded PostgreSQL 17.9 runs on loopback port 54329. Portable C-locale initialization verified. Docker definition remains available for external development environments.
- Environment and random local account/database credentials remain in ignored files. Demo account provisioning rejects production mode/non-loopback database hosts. API binds 0.0.0.0:9000 for preview; no storefront exists at its root.
- Fresh isolated database migrations + seed twice + read-only duplicate audit passed. Three markets, three collections, 12 bilingual products, 24 unique SKUs, stock, shipping, publishable key/channel links, promotion and configured VAT verified.
- Live smoke: health; unauthorized access and bad-password rejection; Store catalog; admin/customer authentication; cart add; oversell rejection; shipping; product/shipping 15% VAT; promotion; Admin customer/inventory/order queries. No fabricated order records or payment completion.
- Migrated ZATCA invoice scaffold query passed. No fiscal XML, signing, QR, authority integration or compliance claim.
- Official Stripe provider pinned and conditionally configured; no keys, charges or webhooks tested. No other gateway implementation claimed.
- Development notification sink discards messages without logging PII, blocked in production. Local events/locking/files must be replaced/hardened for production.
- `pnpm typecheck`, `pnpm build`, `pnpm --filter @bubbles/backend test:seed`, and `pnpm test:smoke` passed. Known transitive built-in-dashboard `cva` TypeScript >=6 peer warning; backend 5.9.3 compiles, built-in admin disabled.

Reproduction and limitations: README.md. The subsequent user continuation authorized Milestone 2 work; its current acceptance status is recorded below.

## Milestone 2 execution ledger

Shared React UI, Tailwind v4 tokens, self-hosted fonts, language routing/preferences and both application preview shells are implemented. `DESIGN.md` records purpose-driven choices, including stable button labels instead of Nova's text-roll and Arabic-specific typography. Root routes and `/[locale]/dev/components` show the workbench, not live catalog/merchant data.

Verified: backend/UI/frontend typecheck, all three builds, locale tests, computed palette contrast, browser interactions at six widths in ar/en on both apps, axe scans in the four tested states, modal keyboard behavior, saved manual language and no-JS content visibility. No runtime errors in final production browser tests.

**Acceptance blocker:** upstream taste-skill gate remains `GATE: OPEN 61` after its configured rounds. No waivers or checker changes. See `docs/M2-DESIGN-GATE.md` for all findings, including layout/focus work and React animation-loader compatibility. This is a partial milestone, not a completed design handoff. Milestone 3 must wait.
