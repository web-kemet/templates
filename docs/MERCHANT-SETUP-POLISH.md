# Merchant setup and shared-navigation polish

## Delivered locally

This is a bounded usability/functionality correction to existing merchant pages, not a new onboarding system or whole-product UI sign-off.

- **Discoverable setup:** Store setup is now a real desktop/mobile navigation destination with an active-page indication. The existing four configuration checks remain read-only.
- **Merchant-facing guidance:** English, Arabic and independently written Turkish copy describes the merchant task rather than backend/Redis/deployment internals. Direct destinations cover brand, market/tax, shipping, products, policies, payments and account security. Applicable tax/invoice obligations remain explicit; the page does not claim fiscal compliance.
- **Working refresh/recovery:** Refresh status requests fresh Next server data, disables itself and shows a localized pending label while refreshing. A normal reload link is available without JavaScript. Failure copy explains retry/contact steps and that saved data has not changed.
- **Honest status:** A compact count says how many configuration records were found, not how many launch requirements passed. Missing, unknown, malformed or duplicate status evidence cannot become configured. Configured still explicitly means review and test. Four settings found is not payment/deployment approval.
- **Store-identity read resilience:** Once normal merchant authentication succeeds, a failed brand-settings read no longer takes down every otherwise usable page through the shared shell. It shows a neutral text identity and a localized service notice, not a replacement merchant logo or fabricated saved settings. Authentication/authorization failures are rethrown; no authentication boundary is bypassed. This does not make the dashboard available when authentication itself is unavailable.
- **Reachable navigation:** The fixed desktop sidebar scrolls within the viewport, keeping lower destinations reachable by keyboard on short screens. The original logo is unchanged during normal operation.
- **Mobile link semantics:** Shared drawer destinations now expose link semantics while retaining their anchor URLs and dialog-close behavior. A real browser click verifies navigation and drawer dismissal. Active-page indication is also passed to mobile destinations.

No backend mutation, setup-completion flag, provider activation, email, data migration, staging change or deployment is introduced.

## Validation

- Dashboard production build passes.
- Shared UI package typecheck passes.
- Two focused parser tests pass, covering all 81 combinations of the three states across four steps, plus malformed, duplicate, missing and unsupported evidence. A deployment-approval field is deliberately not consumed as readiness.
- The existing production-mode Turkish dashboard browser suite passes across **40 populated routes**, existing server-action exercises, 320/390/1440 widths and automated accessibility checks. The native admin adapter is synthetic; this is not actual authentication/provider/native persistence/target acceptance.
- Added cases exercise the actual Next setup page and shell in English/Arabic/Turkish: mixed states, all settings found, malformed status payload, brand-read outage, refresh updating server-rendered states, no horizontal overflow, active-page navigation, short-desktop keyboard reachability, unavailable-state accessibility and mobile drawer click-through.
- The existing browser fixture was repaired to copy the real PostCSS configuration, resolve the now-shared storefront preview imports/types, and expect the intentionally disabled development showcase to return 404 in production. Tests do not reopen that route or replace real styles with a simplified mock.

Repeatable commands:

```sh
node --experimental-strip-types --test tests/setup-status.test.mjs
NODE_OPTIONS=--max-old-space-size=1536 node scripts/test-turkish-dashboard-browser.mjs
NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @bubbles/dashboard build
pnpm --filter @bubbles/ui typecheck
```

Run the production browser suite using the long-running process tool or a terminal budget of several minutes. Its fixture builds and browser checks can exceed a three-minute command timeout. Do not rebuild/delete the shared backend output concurrently with native database regressions.

## Still open

F04 whole-product responsive/RTL/accessibility/error-state acceptance remains open. This slice is not a screen-by-screen sign-off of all features. Actual merchant-authenticated/native connected journeys, provider/payment/inbox behavior, target HTTPS and final design review still need their named acceptance. The overall planning score stays 63.5/100 (about 64%); local checks do not inflate it.
