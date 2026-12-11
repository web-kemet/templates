# Paired hero and product showcase

## User-approved motion exception

The user explicitly requested image-only scroll parallax and an automatic paired hero. This overrides the earlier default against general decorative parallax for this hero only. Text, navigation, product grids and checkout are not scroll-animated. Existing hero text, buttons, intro spacing and grid remain in place. Shared Lucide icons are re-exported through the existing UI package; no animation/carousel dependency was introduced.

## Media

`components/hero-media.tsx` defines paired `backgroundImage` / `productImage` objects. The opening frame keeps the former teal background and honey hero image. Six photographic frames follow (aloe, lavender, strawberry, coffee, charcoal + musk, honey + musk): seven scenes, six distinct products. Background photos are decorative with empty alt text; the active foreground image has localized product alt text, inactive images are hidden from assistive technology.

User-supplied originals are preserved in `assets/bubbles-scenes/`; web-ready WebP derivatives live in `public/bubbles/scenes/`. All fifteen supplied photos are included; selected photos are used in the hero, not all fifteen simultaneously. Existing transparent product assets are reused without mirrored packaging or generated replacements. Photography is mood imagery, not evidence of ingredient sourcing or efficacy.

## Behavior

- Background opacity/scale transition: 1000ms. Product opacity/translate/scale: 700ms. Fixed media slots prevent image-driven layout shifts.
- Automatic cycle: 5600ms after assets are ready; stops on hover, focus within the hero, explicit pause and hidden-tab timer ticks. Manual slide selection is always available.
- Accessible named slide indicators expose `aria-current`. Pause has an explicit toggle state. No auto-advancing live announcements.
- Hero-only passive scroll listener schedules at most one requestAnimationFrame; CSS transforms move background and foreground at distinct depths. Background overscan prevents exposed edges.
- Reduced-motion preference is monitored live. It disables autoplay, parallax and scale/translation transitions; manual switching remains functional. Server markup and no-script mode show the opening frame.
- Initial images use native `fetchPriority="high"` and eager loading. Later images have low-priority/lazy markup and are warmed after hydration before autoplay begins. No Next image optimizer/service is required.

## Product-only swiper

Replaces the editorial StorySlider call sites. Transparent product image centered on the existing light page surface, large localized product name in the logical start corner, arrows and indicators below. Exactly six products: aloe vera, lavender, strawberry, coffee, honey + musk, charcoal + musk. Supports touch swipe, RTL-aware arrow keys, and click controls. It is manual rather than a second competing automatic animation. No ingredient photograph appears behind these products.

This is a presentation refactor: legacy demo records in Medusa are not deleted, re-seeded or renamed. Showcase configuration does not derive its six products from the old twelve-product demo seed. Catalog cleanup is a separate non-destructive data task; current merchant edits are preserved.

## Verification

- `pnpm test:hero-media`: English/Arabic paired switching, six product slots, keyboard controls, synthetic touch swipes, reduced motion, five viewport widths, axe A/AA, no hydration/runtime errors; real timer checks for autoplay, hover pause, explicit pause and scroll transforms.
- `pnpm test:brand-media`: six widths, real image loads, no packaging mirroring, gallery/logo checks and axe in both languages. Updated to allow multiple hero layers and deliberately decode lazy assets before byte assertions.
- `pnpm test:cart`: bilingual purchase-cart regression checks passed.
- Storefront production build and workspace typecheck passed.
- Desktop/mobile screenshots inspected locally. No claim of testing physical touch devices or the user's Windows browser.
