# Merchant customer editor

Status: locally implemented and verified with native workflows, production-built browser fixtures and consolidated acceptance; deployed acceptance remains blocked. Overall project remains approximately 67%, not production-ready.

Authenticated customer detail pages link to an English, Arabic or Turkish editor. Merchants can edit profile first/last name, company and phone, and create, edit or delete saved addresses. Every submission requires explicit confirmation; deletion additionally requires the exact address ID. Countries come from native Medusa region_country records. Country codes are displayed as codes, not invented translations.

Email, account identity, passwords, consent, metadata and default-address settings are not writable. New addresses are not defaults. Editing preserves existing default flags; deleting a default does not select a replacement. Existing order addresses remain historical snapshots.

The backend strictly projects fields, rejects unknown input, caps the request body at 12 KB and saved addresses at 100, and refuses clipped profile/address editing. Each mutation requires a snapshot revision; successful changes invalidate old forms. A per-customer Medusa lock serializes cooperating editor calls only. External native/storefront writers do not acquire this lock, so revision checking is not a cross-system atomic compare-and-swap guarantee. Country snapshots are bounded at 300 records. Reads use repeatable-read snapshots and a two-second SQL timeout. Routes require merchant authentication, reject query parameters and return private/no-store responses with generic errors.

## Local evidence

- Backend build: PASS (`.local/customer-editor-build.log`).
- Dashboard typecheck and production build: PASS (`.local/customer-editor-typecheck.log`, `.local/customer-editor-dashboard-build.log`).
- Customer focused tests: 6 PASS (`.local/customer-editor-unit.log`).
- Disposable native schema suite: PASS (`.local/customer-editor-native.log`); added fixture in `scripts/fixtures/native-customer-editor.cjs` exercises actual Medusa workflows for profile/address CRUD, stale/duplicate rejection, foreign-address rejection, native countries, 100-address cap, overflow, clipping and preservation of email/account/metadata/default flags/order snapshots.

- Real production-built editor pages/server actions with synthetic authenticated admin: EN/AR/TR profile/address CRUD, stale forms, exact delete confirmation, protected-field absence, mobile 320–1440px, RTL, axe and no-JavaScript submission PASS. This is not real login acceptance.
- Consolidated release run: all 10 local suites PASS, 81 focused regressions; `.local/acceptance-38595d40-1116-4716-bf8f-055332a909f2/report.json`. Expected exit 2: deployment BLOCKED, not run.

The browser fixture exposed that `no-referrer` causes Chromium no-JavaScript form POSTs to send a null Origin, rejected by Next Server Actions. Only editor HTML uses `same-origin` header/metadata; external requests still receive no referrer. Directory/detail and backend JSON retain `no-referrer`. Origin validation remains enabled.

This evidence is not deployed persistence, provider, legal or production acceptance.
