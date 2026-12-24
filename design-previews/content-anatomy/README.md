# bubbles content-editor anatomy previews

Eight separate transparent PNG guidance illustrations extending the approved
[homepage hero](../bubbles-hero-anatomy-cutout-v2.png). These are stylized design
assets, not pixel-exact screenshots, executable editors, or deployed functionality.
Colors follow the shared bubbles palette. All eight have RGBA alpha channels,
fully transparent outer corners and transparent outer canvas; white/aqua areas
inside the illustrations remain opaque intentionally.

## Field coverage

| Illustration | Content-editor field families covered |
| --- | --- |
| [Product collection](products.png) | `products_title_*`, `products_body_*`, `featured_handles`; product photos/names/prices are sourced from Products, not edited as arbitrary content. Visibility comes from `home_sections`. |
| [Why shop with us](why-shop-with-us.png) | `why_title_*`, `why_body_*`, `why_image`, `why_alt_*`, four `feature_N_title_*` and `feature_N_body_*` pairs; homepage visibility. |
| [About our products](about-our-products.png) | `help_title_*`, `help_body_*`, `help_points_*`, `help_image`, `help_image_2`, `help_image_3`, `help_alt_*`. |
| [Product slideshow](product-slideshow.png) | `slide_count`; each slide's `name_*`, `product`, `image`, `hero_image`, `background`, `alt_*`. The separate hero artwork explains the banner's headline, description and CTA labels. |
| [About page](about-page.png) | `about_title_*`, `about_body_*`; the story-text area, not new team/video/timeline features. |
| [Navigation and sections](navigation-and-sections.png) | `navigation`, `home_sections`; required Shop link and theme-controlled section order. |
| [Footer](footer.png) | `footer_links_1`, `footer_links_2`, `footer_links_3`, `footer_note_*`; no newsletter activation or brand settings are implied. |
| [Policies and search description](policies-and-search-description.png) | `privacy_*`, `terms_*`, `shipping_*`, `returns_*`, `seo_description_*`; policy plain-text import, draft/publish distinction. This is an explanatory editing illustration, not an existing combined editor screenshot. |

`*` means the English/Arabic storefront fields currently supported by this content
schema. These English-language illustration labels are not yet translated artwork.
Accessible image descriptions are metadata, not visible captions. Search engines
can rewrite snippets. PDF/DOCX import and full live storefront preview are not
implemented by these illustrations. The generated product imagery and short text
are illustrative, not an authoritative catalog or legal policy.

## Status

Integrated into the dashboard content-editor source as section-specific guides;
not deployed and not a new source archive. Optimized transparent WebP copies live
in `apps/dashboard/public/content-guides/` and are rendered by
`apps/dashboard/components/content-editor-section.tsx`. Original PNGs remain here.
The editor places each guide beside its own fields on desktop and above them on
mobile; native modal enlargement has keyboard/Escape close and focus restoration.
Existing staging data/settings remain unchanged. Overall project completion remains
about 61% (55–65% planning range); making artwork does not close functional gates.
