# Third-party notices

Backend configuration and seed workflows adapt Medusa and medusa-starter-default examples.
Source: https://github.com/medusajs/medusa and https://github.com/medusajs/medusa-starter-default

## Medusa — MIT

Except for the Enterprise Edition materials identified in
ENTERPRISE-LICENSE.md, the repository is licensed under the MIT License below.
The Enterprise Edition materials are not licensed under the MIT License and
are governed by ENTERPRISE-LICENSE.md and, where applicable, a separate
commercial agreement with MedusaJS, Inc.

The MIT License (MIT)

Copyright (c) 2021 Medusajs

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Frontend sources and fonts

The new frontend uses Base UI-backed shadcn composition patterns, adapted with the licensed Nova design system. Upstream sources: https://github.com/shadcn-ui/ui and https://github.com/mui/base-ui (MIT; installed packages retain their notices). No raw template app is redistributed as a standalone theme. Nova's Satoshi/Gambarino font assets are used under the supplied commercial template license; embedded font notices are retained.

IBM Plex Sans Arabic is distributed through `@fontsource/ibm-plex-sans-arabic` under SIL Open Font License 1.1. Its full notice is retained at `docs/licenses/IBM-Plex-Sans-Arabic-OFL.txt`.

## Furni — Untree.co, CC BY 3.0

Storefront composition adapted from local `_templates/furni-v1.0.0/index.html` and `shop.html`, by Untree.co (https://untree.co/), licensed under https://creativecommons.org/licenses/by/3.0/. Changes: furniture storefront adapted to bubbles soap, rewritten as React/Tailwind, Arabic/RTL support, shared controls and user-specified palette. The faithful-port correction temporarily includes selected original furniture/reference media in `apps/storefront/public/furni`, clearly labelled as reference imagery pending bubbles photography. Bootstrap and original theme scripts are not included. Source CSS geometry and hover transitions are adapted into scoped `apps/storefront/app/furni.css`.

## InApp — Codescandy, MIT

Merchant layout adapted from local `_templates/inapp-v1.0.0/src/index.html` and `inventory.html`. Rewritten as React/Tailwind with bilingual copy and disconnected states instead of demo metrics. Full MIT notice: `docs/licenses/InApp-MIT.txt`.

### Storefront attribution placement

The public storefront uses a neutral "Licenses" footer link to `/licenses.txt`.
That file retains the design title, author/source, CC BY 3.0 license link and an
adaptation notice. Upstream names are not presented as store branding. Required
license notices and internal dependency identifiers are intentionally retained.
