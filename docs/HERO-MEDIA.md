# Paired hero and product showcase

## User-approved motion exception

The user explicitly requested image-only scroll parallax and an automatic paired hero. This overrides the earlier default against general decorative parallax for this hero only. Text, navigation, product grids and checkout are not scroll-animated. Existing hero text, buttons and intro grid remain in place. The latest user reference supersedes the old teal opening: the hero now uses a taller immersive stage and full-bleed photography from the first frame. Shared Lucide icons are re-exported through the existing UI package; no animation/carousel dependency was introduced.

## Media

`components/hero-media.tsx` defines paired `backgroundImage` / `productImage` objects. Six photographic frames correspond to six distinct products. The opening frame pairs the supplied yellow honey photograph with the existing honey hero cutout. There is no teal-only opening slide. Background photos are decorative with empty alt text; the active foreground image has localized product alt text, inactive images are hidden from assistive technology.

User-supplied originals are preserved in `assets/bubbles-scenes/`; web-ready WebP derivatives live in `public/bubbles/scenes/`. All fifteen supplied photos are included; selected photos are used in the hero, not all fifteen simultaneously. Existing transparent product assets are reused without mirrored packaging or generated replacements. Photography is mood imagery, not evidence of ingredient sourcing or efficacy.

## Behavior

- Background opacity/scale transition: 1000ms. Product opacity/translate/scale: 700ms. Fixed media slots prevent image-driven layout shifts.
- Automatic cycle: 3500ms after assets are ready; stops on hover, focus within the hero, explicit pause and hidden-tab timer ticks. Manual slide selection is always available.
- Accessible named slide indicators expose `aria-current`. Pause has an explicit toggle state. No auto-advancing live announcements.
- Hero-only passive scroll listener feeds a smoothed requestAnimationFrame loop, which stops once settled. Scroll progress moves the background at 55% and product at 30% of hero exit distance; text and scrim stay in their native layer. Background overscan prevents exposed edges. This recreates the supplied layered-scroll concept without installing GSAP or Lenis: no global ticker, global trigger cleanup, lag-smoothing changes or page-wide scroll interception. All listeners/frames are component-scoped and cleaned up.
- Reduced-motion preference is monitored live. It disables autoplay, parallax and scale/translation transitions; manual switching remains functional. Server markup and no-script mode show the opening frame.
- Initial images use native `fetchPriority="high"` and eager loading. Later images have low-priority/lazy markup and are warmed after hydration before autoplay begins. No Next image optimizer/service is required.

## Product-only swiper

Replaces the editorial StorySlider call sites. Reference: https://royalbev.com/ — its fetched Our Products content established numbered product slides, a large product presentation and a product exploration action. This is an adaptation, not a pixel-exact copy or reuse of its assets. The revised bubbles stage has an Our products heading, 01 / 06 counter, large localized product name, dominant cutout, next-product preview, collection link, six named product selectors and previous/next arrows. The light surface has no ingredient photograph. Desktop mouse drag and touch swipe are supported; mobile stacks the typography and image rather than shrinking the desktop composition. Exactly six products: aloe vera, lavender, strawberry, coffee, honey + musk, charcoal + musk. Supports touch swipe, mouse drag, RTL-aware arrow keys, and click controls. It is manual rather than a second competing automatic animation. No ingredient photograph appears behind these products.

This is a presentation refactor: legacy demo records in Medusa are not deleted, re-seeded or renamed. Showcase configuration does not derive its six products from the old twelve-product demo seed. Catalog cleanup is a separate non-destructive data task; current merchant edits are preserved.

## Verification

- `pnpm test:hero-media`: English/Arabic paired switching, six product slots, keyboard controls, synthetic touch swipes, reduced motion, five viewport widths, axe A/AA, no hydration/runtime errors; real timer checks for autoplay, hover pause, explicit pause and scroll transforms.
- `pnpm test:brand-media`: six widths, real image loads, no packaging mirroring, gallery/logo checks and axe in both languages. Updated to allow multiple hero layers and deliberately decode lazy assets before byte assertions.
- `pnpm test:cart`: bilingual purchase-cart regression checks passed.
- Storefront production build and workspace typecheck passed.
- Desktop/mobile screenshots inspected locally. No claim of testing physical touch devices or the user's Windows browser.

Latest verification also checks six full-bleed hero backgrounds (including the first honey photograph) and six named product selectors. The Explore the collection action uses catalog search rather than inventing product detail URLs for records missing from the legacy seed. No database changes are part of this design revision.

## Navigation and shop follow-up

Services was removed from the public route allowlist, desktop/mobile navigation and footer. Both localized service URLs now return 404. Shop (including collection views) uses the same paired photographic hero with existing shop/collection heading and CTAs. Catalog pagination is 12 items per page, not an overall 12-product cap; filtering and sorting still happen before pagination. Unit tests cover 13 items across two pages; bilingual browser tests cover 12 seeded items, shop media, no Services links, removed-route 404, filters, accessible responsive layouts and cart addition.
