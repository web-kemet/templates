# Supplied bubbles media integration

## Sources and preparation

The twelve new PNG originals are retained unchanged in `assets/bubbles-media/`. They include nine transparent product/composition cutouts, a reversed wordmark, the palette bubble icon and the basket/towels lifestyle photograph. Actual alpha channels were verified; the apparent black backdrop in the attachment viewer is not burned into these cutouts.

`scripts/prepare-brand-media.py` (Pillow) creates optimized, alpha-preserving WebP derivatives, trimming transparent padding and adding a small consistent safety margin. It never synthesizes or retouches packaging, text or product details. The wordmark has an additional single-color Deep Teal Ink derivative for light surfaces, using the supplied silhouette; the reversed original remains for the mint header. The supplied icon becomes the favicon/apple icon in both apps. Original source size is approximately 9.9 MB; web-ready storefront set is approximately 607 KB. No image-generation call was needed: the supplied assets covered these placements.

Run locally with Pillow installed, for example `.venv/bin/python scripts/prepare-brand-media.py`. `.venv/` is ignored. Pillow is only an asset-preparation dependency, not a new app runtime stack.

## Placements

- Storefront header: supplied reversed wordmark; light footer and merchant sidebar: palette-ink wordmark. Accessible brand alt text preserved.
- Hero on the existing Furni image-hero pages: transparent honey hexagon mockup, with the split composition, dotted decoration and CTA hierarchy retained. Image eager/high priority; no image mirroring in RTL (packaging text must remain readable).
- Why/lifestyle section: supplied basket/towels photograph.
- Furni overlapping collage: basket photo plus aloe/lavender cutouts; existing collage geometry retained.
- Journal previews and article imagery: supplied basket, lineup and honey cutout. Editorial copy remains identified as draft content, not fabricated testimonials or product benefits.
- Footer's original floating-sofa position: supplied Skywash cutout. Skywash is a decorative media asset only; no product, weight, efficacy, price or stock was invented for it.
- Honey and lavender catalog thumbnails: supplied transparent cutouts via Medusa; the previously attached environmental photographs remain in their galleries. Exact matched products only. `node scripts/apply-cutout-media.mjs` explicitly reproduces this local-development import, preserving gallery URLs and reusing an existing cutout URL on serial reruns.
- Home/services merchandising puts already-photographed products first without changing shop search/sort semantics. Popular products and cart use live Medusa media. Existing cart titles and thumbnails are refreshed from the corresponding current catalog product.
- Products lacking photos now use an intentionally neutral bubbles-style placeholder SVG, not a chair or an unrelated scent's cutout. A short notice on shop/unphotographed detail pages explains pending product photography.
- All remaining supplied sources/derivatives are retained for appropriate future catalog/media use. Aloe vera, strawberry, musk + charcoal and coffee still have no exact existing catalog products; they were not silently assigned to unrelated seeded products. This work does not invent definitions or publish new products.

Furni attribution remains. The original Furni reference asset directory remains for provenance; storefront content no longer references its furniture imagery. Its dots and structural CSS remain part of the faithful port. No Bootstrap or second UI system was introduced.

## Verification and limits

- Production builds passed for storefront/dashboard; workspace typecheck passed.
- `pnpm test:brand-media`: English/Arabic, six widths, actual loaded image bytes, no `/furni/` image references, logos/favicon, no RTL packaging mirroring, real honey cutout and preserved gallery, accessibility scans and no captured page errors.
- `pnpm test:furni`: both locales, 12 routes × 6 widths, WCAG A/AA scans, card lift/plus, live cart add/quantity/coupon/persistence/remove, address/tax/shipping, mobile menu and no hydration errors.
- `pnpm test:ui`: both app workbenches, six widths, accessibility, locale persistence and server-visible/no-JS content.
- Desktop English and mobile Arabic homepage screenshots were visually reviewed; footer image load separately verified after scrolling into view (it is lazy loaded). Evidence is in ignored `.local/brand-*.log` and `.local/ui-checks/brand-*`.
- Store/API features, payment limitations and prototype notices remain unchanged. Product-description claims such as organic, dermatologist-tested, skin relief or pH were **not** inferred from packaging or copied into catalog text.
- Uploaded Medusa copies still rely on local-development disk; production needs durable storage/provider setup as documented in `MERCHANT-MEDIA.md`.
- Historical taste/design acceptance remains OPEN; this does not reset its rounds or claim acceptance of the overall milestone.
