# Load-aware image preloader

The user-provided two-shape, 65px animation is reproduced using the same inset keyframes, 2.5-second cycle and -1.25-second second-shape delay. Rings use Sparkling Mint (#0F7D73) and Periwinkle Calm (#664FB2), on Foam White (#FCFDFD) with Deep Teal Ink text (#123C42).

## Conditions

`PageImageLoader` is mounted once in the storefront locale layout inside Suspense. It scans the committed route DOM on the next animation frame and resets on pathname/search changes.

Only rendered `<img>` elements intersecting the viewport qualify. Hidden elements, zero-opacity/inactive slides, hidden ancestors, off-screen content and future slideshow images do not gate the page. The decorative hero background container is explicitly included despite its accessibility-only `aria-hidden` attribute. CSS background images are not monitored; the current hero uses actual image elements.

Completed images are skipped, including failed images. Outstanding images register load/error listeners with a race recheck. The panel appears only if qualifying images are still pending after 120ms; this is an anti-flash delay, not a minimum display duration. It disappears immediately when all tracked images settle. An eight-second ceiling and localized Dismiss action prevent indefinite waiting. No fake percentage, route-network progress indicator or intentional dwell time is shown.

The panel is non-modal in the lower logical-end corner. It does not obscure the whole page, trap focus, lock scroll or make content inert. With JavaScript disabled it never appears and does not hide content. Under reduced motion the two colored shapes remain static. DOM observers, event listeners, animation frames and timers are removed when completed or unmounted. It tracks the initially committed viewport image set, not arbitrary images inserted later or subsequently scrolled into view.

Hero image warming now includes the initial foreground/background as well as later slides, so autoplay cannot begin before the first frame's media resolves. Later frames still do not delay the page's loader.

## Verification

`pnpm test:image-loader` uses real browser image request interception:

- English/Arabic visible-image hold then release, loader copy and ring accessibility checks.
- Reduced-motion shapes are static.
- Warm reload bypass and destination-page image checks.
- Explicit dismiss while an image remains stalled.
- Inactive-slide and off-screen image requests held without triggering the loader.
- Image errors resolve without an indefinite panel.
- A stalled request stops showing the loader after eight seconds.

Storefront production build, workspace typecheck and paired-hero regression tests passed. These are sandbox tests, not a claim of testing the user's Windows browser. This change does not reconcile catalog records or implement checkout/payment completion; those remain the subsequent planned commerce slices.
