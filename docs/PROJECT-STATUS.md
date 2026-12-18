# Project status

The authoritative status register is [Current checklist](CURRENT-CHECKLIST.md).

**Overall ~67% engineering estimate; not production-ready.** This supersedes the stale 53% headline and old equal-weight milestone arithmetic. No measured earned-value or production-readiness percentage exists; local implementation, local verification and deployment acceptance are separate states.

Use the checklist for current scope, evidence, unfinished work and release gates. Use `REQUIREMENTS-AND-ROADMAP.md` for requirements and the feature documents for technical contracts. Do not recreate competing status tables here.

Progress replies should include a small overall estimate and explicitly identify unverified or externally blocked work. Small commits do not automatically increase the percentage.

## Latest reassessment

Revised from approximately 66% to **67%** after adding native collection/category creation, editing, hierarchy and visibility controls, guarded empty deletion, and product memberships in EN/AR/TR. Native workflows, stale-form/payload/hierarchy/reference bounds and populated real-component/server-action browser flows pass locally. This completes the bounded collection/category portion of C11, not complete merchant management or deployment acceptance.

The prior 66% checkpoint credited the full Turkish dashboard, merchant-only language negotiation and saved preference, form/auth redirects and encrypted auth-email locale handling. Current acceptance has 39 populated dashboard scenarios and 84 focused regressions across 10 passing local suites. Customer profile and saved-address editing now also passes native and EN/AR/TR browser acceptance. Native delivery confirmation now passes native rollback/replay/preservation and EN/AR/TR browser checks. Selected-item shipping for supported admission orders now preserves residual reservations and supports delivery across split shipments, with native/browser acceptance. Bounded review-intake withdrawal/escalation now preserves history and safely updates shipping admission; it does not resolve financial commands. Order lifecycle remains partial: returns, partial refunds, conventional-payment partial shipping and wider provider exception handling are not finished. Full analytics, customer identity/consent, advanced discounts and wider merchant/order/invoice/compliance functionality, security/dependency remediation, deployment/provider and disaster-recovery gates remain open. The estimate is subjective (roughly ±5 points), not earned-value arithmetic.
