# Platform evidence index

Current delivery status: [single current checklist](CURRENT-CHECKLIST.md). Overall **63.5/100 (~64%, planning range 58–68%), not production-ready**.

The previous append-only platform log is retained as [historical checkpoints](archive/PLATFORM-CHECKPOINTS.md). Its old counts, staff-role suggestions, percentages and “latest” labels are not active requirements or current status.

Technical evidence by slice:

- [Brand/media](BRAND-MEDIA.md), [content/navigation](STOREFRONT-CONTENT.md), [media library](MEDIA-LIBRARY.md)
- [Customer profile and saved-address editing](MERCHANT-CUSTOMER-EDITOR.md)
- [Collection/category management](MERCHANT-TAXONOMY.md)
- [Commerce configuration](COMMERCE-CONFIGURATION.md), [products](MERCHANT-PRODUCTS.md), [variants and stock](MERCHANT-VARIANTS-STOCK.md)
- [Blog](BLOG-CMS.md), [bulk imports](BULK-PRODUCT-IMPORT.md), [spreadsheet exports](SPREADSHEET-IMPORT-EXPORT.md), [private report jobs](PRIVATE-REPORT-JOBS.md), [capture/refund movements](PAYMENT-MOVEMENT-REPORTS.md)
- [Order lifecycle / delivery confirmation](ORDER-LIFECYCLE.md), [selected-item shipments](PARTIAL-FULFILLMENT.md), [review decisions](ORDER-REVIEW-DECISIONS.md)
- [Payments](PAYMENT-SLICE-REVIEW.md), [order operations](PAID-ORDER-OPERATIONS.md), [refunds](ORDER-REFUNDS.md)
- [Notifications closeout](NOTIFICATIONS-CLOSEOUT.md), [Turkish dashboard (locally complete)](MERCHANT-TURKISH-LOCALIZATION.md)
- [Deployment](DEPLOYMENT.md), [consolidated acceptance](CONSOLIDATED-ACCEPTANCE.md)

One merchant account, one shipping point, independent self-hosted installations. No staff hierarchy or multi-warehouse scope. Provider/DNS/credential actions remain deferred until immediately before approved test deployment.

- Local closeout additions: [payment-off preservation upgrade / rollout plan](CONVENTIONAL-CHECKOUT-UPGRADE.md), [manual Moyasar test-webhook onboarding](MOYASAR-WEBHOOK-ONBOARDING.md). Actual Docker/target/provider acceptance remains open.
