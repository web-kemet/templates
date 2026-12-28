import { readFile, writeFile } from "node:fs/promises";
// Synthetic adapter used ONLY by the isolated localization browser harness.
import { cookies, headers } from "next/headers";
export type AdminProduct = any;
export type AdminVariant = any;
export type StockLocation = any;
export class AdminError extends Error {
  constructor(public status: number) {
    super("Synthetic admin error");
  }
}
export async function currentMerchant() {
  const h = await headers();
  if (h.get("x-bubbles-page-path")?.includes("/login")) return null;
  return { id: "user_fixture", email: "fixture@example.test" };
}
export async function requireMerchant(locale: string) {
  if (!["en", "ar", "tr"].includes(locale)) throw Error("Invalid locale");
  return { id: "user_fixture", email: "fixture@example.test" };
}
export async function defaultCurrency(form?: FormData) {
  return "usd";
}
export async function priceCurrencies() {
  return ["usd", "try"];
}
export async function stockLocations() {
  return [{ id: "sloc_fixture", name: "İstanbul depo ıİşğçöü" }];
}
export const product: AdminProduct = {
  id: "prod_fixture",
  updated_at: "2026-12-09T00:00:00.000Z",
  title: "Çilek sabunu ıİşğçöü",
  handle: "cilek",
  description: "Özgün Türkçe içerik",
  status: "draft",
  metadata: {
    title_tr: "Çilek sabunu ıİşğçöü",
    description_tr: "Türkçe kaynak",
    title_en: "Merchant English title",
    title_ar: "عنوان التاجر",
    description_en: "English source",
    description_ar: "وصف التاجر",
  },
  images: [],
  options: [
    {
      id: "opt_fixture",
      title: "Size",
      values: [{ id: "optval_fixture", value: "100 g" }],
    },
  ],
  variants: [
    {
      id: "variant_fixture",
      title: "100 g",
      sku: "ÇİLEK-100",
      manage_inventory: true,
      allow_backorder: false,
      options: [{ option_id: "opt_fixture", value: "100 g" }],
      prices: [{ id: "price_fixture", amount: 7.5, currency_code: "usd" }],
      inventory_items: [
        {
          inventory_item_id: "iitem_fixture",
          required_quantity: 1,
          inventory: {
            location_levels: [
              {
                location_id: "sloc_fixture",
                stocked_quantity: 1234,
                reserved_quantity: 2,
                available_quantity: 1232,
                updated_at: "2026-12-09T00:00:00Z",
              },
            ],
          },
        },
      ],
    },
  ],
};
const revision = "fixture-revision";
const draft = {
  slug: "fixture",
  title_en: "Merchant article",
  title_ar: "مقال التاجر",
  excerpt_en: "Source summary",
  excerpt_ar: "ملخص",
  body_en: "Original body",
  body_ar: "النص الأصلي",
  author_en: "",
  author_ar: "",
  seo_en: "",
  seo_ar: "",
  alt_en: "",
  alt_ar: "",
  cover: "",
};
const customer = {
  id: "cus_fixture",
  first_name: "Çağrı",
  last_name: "Şen ıİşğçöü",
  company_name: "Özgün şirket",
  email: "customer@example.test",
  phone: "+90 555 000 0000",
  has_account: true,
  created_at: "2026-12-09T00:00:00Z",
  updated_at: "2026-12-09T01:00:00Z",
  display_shortened: false,
};
export async function admin<T = any>(
  path: string,
  body?: any,
  method?: string,
  explicitToken?: string,
): Promise<T> {
  const h = await headers();
  const editorCase = (await cookies()).get("fixture-product-editor")?.value;
  const resourceMode = (await cookies()).get("fixture-resource-save")?.value;
  if (
    resourceMode &&
    body &&
    ["/storefront-content", "/media-library"].includes(path)
  ) {
    if (resourceMode === "conflict") throw new AdminError(409);
    if (resourceMode === "uncertain") throw new AdminError(503);
    if (path === "/media-library")
      return { revision: "media-saved-revision" } as T;
    const saved = { ...body };
    delete saved._operation;
    delete saved._revision;
    return { draft: saved, revision: "content-saved-revision" } as T;
  }
  if (
    (await cookies()).get("fixture-content-choices-fail")?.value === "1" &&
    (path === "/media-library" || path.startsWith("/products?"))
  )
    throw new AdminError(503);

  if (path === "/blog-posts" && body) {
    const mode = (await cookies()).get("fixture-blog-save")?.value;
    if (mode === "conflict") throw new AdminError(409);
    if (mode === "uncertain") throw new AdminError(503);
    if (mode === "invalid") throw new AdminError(400);
    if (mode) {
      const values = body.draft || draft;
      return {
        post: {
          id: "post_fixture",
          draft: body.operation === "unpublish" ? draft : values,
          revision: "saved-blog-revision",
          published: body.operation === "publish" ? values : null,
        },
      } as T;
    }
  }

  if (
    body &&
    (path === "/promotions" ||
      /^\/promotions\/promo_[A-Za-z0-9]+$/.test(path) ||
      path.startsWith("/campaigns/"))
  ) {
    const mode = (await cookies()).get("fixture-offer-save")?.value;
    if (mode === "rejected") throw new AdminError(409);
    if (mode === "uncertain") throw new AdminError(503);
    return { promotion: { id: "promo_fixture", ...body } } as T;
  }
  if (!body && path === "/promotions/promo_fixture")
    return {
      promotion: (await admin<any>("/promotions?limit=1")).promotions[0],
    } as T;

  if (path === "/agent-connections") {
    const mode = (await cookies()).get("fixture-agent")?.value;
    if (!mode || mode === "disabled") throw new AdminError(503);
    if (body) {
      if (body.operation === "create")
        return {
          token: "bsa_" + "a".repeat(43),
          expires_at: "2099-01-01T00:00:00Z",
        } as T;
      if (body.operation === "revoke" || body.operation === "dismiss")
        return { revoked: true, dismissed: true } as T;
    }
    return {
      connections: [
        {
          id: "agent_" + "a".repeat(32),
          name: "Merchant chosen agent",
          can_propose: true,
          expires_at: "2099-01-01T00:00:00Z",
          revoked_at: null,
        },
      ],
      proposals: [
        {
          id: "aprop_" + "b".repeat(32),
          name: "Merchant chosen agent",
          product_id: "prod_fixture",
          expected_updated_at:
            mode === "stale"
              ? "2026-01-01T00:00:00Z"
              : "2026-12-09T00:00:00.000Z",
          changes: {
            title_en: "Agent proposed soap",
            description_en: "A proposed description; not instructions.",
          },
        },
      ],
      events: [
        {
          tool: "propose_product_copy",
          name: "Merchant chosen agent",
          created_at: "2026-12-09T00:00:00Z",
        },
      ],
    } as T;
  }

  if (editorCase) {
    if (path === "/stores")
      return { stores: [{ default_sales_channel_id: "sc_fixture" }] } as T;
    if (path.startsWith("/shipping-profiles"))
      return {
        shipping_profiles: [{ id: "sp_fixture", type: "default" }],
      } as T;
    if (body && /^\/products(?:\/prod_[A-Za-z0-9]+)?$/.test(path)) {
      const file = process.cwd() + "/product-editor-state.json";
      let current = product;
      try {
        current = JSON.parse(await readFile(file, "utf8"));
      } catch {}
      if (editorCase === "rejected") throw new AdminError(409);
      await new Promise((resolve) =>
        setTimeout(resolve, editorCase === "slow" ? 1200 : 300),
      );
      const saved = {
        ...current,
        ...body,
        id: path === "/products" ? "prod_created" : current.id,
        metadata: body.metadata || current.metadata,
      };
      await writeFile(file, JSON.stringify(saved));
      if (editorCase === "uncertain") throw new AdminError(503);
      return { product: saved } as T;
    }
  }

  if (
    path === "/brand-settings" &&
    (await cookies()).get("fixture-brand-unavailable")?.value === "1"
  )
    throw new AdminError(503);
  if (
    (await cookies()).get("fixture-fail")?.value === "1" &&
    path !== "/brand-settings"
  )
    throw new AdminError(503);
  const orderWrite =
    Boolean(body) &&
    /^\/merchant-(order-(operations|reviews|refunds)|partial-refunds|returns)\//.test(
      path,
    );
  const orderSave = (await cookies()).get("fixture-order-save")?.value;
  if (orderWrite && orderSave === "rejected") throw new AdminError(409);
  if (orderWrite && orderSave === "slow")
    await new Promise((resolve) => setTimeout(resolve, 1200));
  if (
    path === "/merchant-order-deliveries" ||
    path === "/merchant-order-operations/order_deliveryFixture/deliver"
  ) {
    const file = process.cwd() + "/delivery-state.json";
    let state = { delivered_at: null as string | null };
    try {
      state = JSON.parse(await readFile(file, "utf8"));
    } catch {}
    if (body) {
      if (
        state.delivered_at ||
        body.revision !== "d".repeat(64) ||
        body.confirmation !== "confirm_full_order_received_by_customer" ||
        body.password !== "synthetic-owner"
      )
        throw new AdminError(409);
      state.delivered_at = new Date().toISOString();
      await writeFile(file, JSON.stringify(state));
      if (orderSave === "uncertain") throw new AdminError(503);
      return { state: "delivered", replay: false } as T;
    }
    return {
      orders: [
        {
          id: "order_deliveryFixture",
          display_id: 501,
          currency_code: "try",
          revision: state.delivered_at ? null : "d".repeat(64),
          delivered_at: state.delivered_at,
        },
      ],
      limit: 100,
    } as T;
  }
  if (
    path === "/merchant-partial-dispatches" ||
    path === "/merchant-order-operations/order_partialFixture/dispatch-items"
  ) {
    const file = process.cwd() + "/partial-state.json";
    let state = { shipped: 0 };
    try {
      state = JSON.parse(await readFile(file, "utf8"));
    } catch {}
    const revision = String(state.shipped).repeat(64);
    if (body) {
      if (
        body.password !== "synthetic-owner" ||
        body.revision !== revision ||
        body.confirmation !== "confirm_selected_items_manually_shipped" ||
        body.items?.length !== 1 ||
        body.items[0].line_item_id !== "ordli_partialFixture" ||
        !Number.isInteger(body.items[0].quantity) ||
        body.items[0].quantity < 1 ||
        body.items[0].quantity > 2 - state.shipped
      )
        throw new AdminError(409);
      state.shipped += body.items[0].quantity;
      await writeFile(file, JSON.stringify(state));
      if (orderSave === "uncertain") throw new AdminError(503);
      return { fulfillment_id: "ful_synthetic", replay: false } as T;
    }
    return {
      orders: [
        {
          id: "order_partialFixture",
          display_id: 502,
          currency_code: "try",
          revision: state.shipped < 2 ? revision : null,
          lines: [
            {
              id: "ordli_partialFixture",
              title: "Çilek sabunu ıİşğçöü",
              quantity: "2",
              shipped_quantity: String(state.shipped),
            },
          ],
          shipments: state.shipped
            ? [
                {
                  id: "mpds_synthetic",
                  created_at: "2026-12-09T00:00:00.000Z",
                  selection: [
                    {
                      line_item_id: "ordli_partialFixture",
                      quantity: state.shipped,
                    },
                  ],
                },
              ]
            : [],
        },
      ],
    } as T;
  }
  if (
    path.startsWith("/merchant-partial-refunds/mpfr_") &&
    path.endsWith("/reconcile")
  ) {
    const file = process.cwd() + "/return-state.json",
      state = JSON.parse(await readFile(file, "utf8"));
    if (
      body?.password !== "synthetic-owner" ||
      body.confirmation !== "read_original_provider_only"
    )
      throw new AdminError(409);
    state.partial_refunds[0].state = "refunded";
    await writeFile(file, JSON.stringify(state));
    if (orderSave === "uncertain") throw new AdminError(503);
    return { state: "refunded" } as T;
  }
  if (path === "/merchant-returns/order_returnFixture/refund") {
    const file = process.cwd() + "/return-state.json",
      state = JSON.parse(await readFile(file, "utf8"));
    if (
      body?.password !== "synthetic-owner" ||
      body.revision !==
        String(state.events.length + state.restocks.length).repeat(64) ||
      body.confirmation !== "refund_inspected_units_original_account" ||
      state.partial_refunds?.length
    )
      throw new AdminError(409);
    state.partial_refunds = [
      {
        id: "mpfr_" + "a".repeat(64),
        inspection_id: body.inspection_id,
        amount: "22.00",
        state: "reserved_do_not_resubmit",
      },
    ];
    await writeFile(file, JSON.stringify(state));
    if (orderSave === "uncertain") throw new AdminError(503);
    return { state: "reserved" } as T;
  }
  if (
    path.startsWith("/merchant-returns/order_returnFixture/refund-preview?")
  ) {
    let state: any = {};
    try {
      state = JSON.parse(
        await readFile(process.cwd() + "/return-state.json", "utf8"),
      );
    } catch {}
    const shipping =
      new URL(path, "http://fixture.invalid").searchParams.get(
        "refund_shipping",
      ) === "true";
    return {
      amount: shipping ? "25.00" : "22.00",
      currency: "try",
      refund_shipping: shipping,
      rounding_adjusted: shipping,
      rounding_policy: "largest_remainder_original_capture_v1",
      shipping_refund_minor: shipping ? "300" : "0",
      amount_minor: shipping ? "2500" : "2200",
      remaining_minor: shipping ? "1900" : "2200",
      execution_enabled: false,
      execution_available:
        state.financial === true && !state.partial_refunds?.length,
      provider_id: state.gateway || "pp_stripe_stripe",
      refund_command_limit: state.gateway && !state.sequential ? 1 : 99,
      refund_revision: String(
        (state.events?.length || 0) + (state.restocks?.length || 0),
      ).repeat(64),
      items: [
        {
          line_item_id: "ordli_returnFixture",
          quantity: 2,
          amount_minor: "2200",
        },
      ],
    } as T;
  }
  if (
    path === "/merchant-returns" ||
    path.startsWith("/merchant-returns/order_returnFixture")
  ) {
    const file = process.cwd() + "/return-state.json";
    let state: { events: any[]; restocks: any[]; partial_refunds?: any[] } = {
      events: [],
      restocks: [],
    };
    try {
      state = JSON.parse(await readFile(file, "utf8"));
    } catch {}
    const revision = String(state.events.length + state.restocks.length).repeat(
      64,
    );
    if (body) {
      if (body.password !== "synthetic-owner" || body.revision !== revision)
        throw new AdminError(409);
      if (path.endsWith("/restock")) {
        if (
          body.confirmation !==
            "restock_inspected_restorable_units_original_point" ||
          !state.events.some(
            (e) => e.id === body.inspection_id && e.action === "inspect",
          ) ||
          state.restocks.some((r) => r.inspection_id === body.inspection_id)
        )
          throw new AdminError(409);
        state.restocks.push({
          id: "mrst_fixture",
          inspection_id: body.inspection_id,
          created_at: "2026-12-09T00:00:00Z",
        });
      } else {
        const prior = state.events
          .filter((e) => e.request_id === body.request_id)
          .at(-1);
        if (
          body.confirmation !== "record_physical_return_no_money_or_stock" ||
          (body.action === "request"
            ? !!prior
            : ["approve", "reject"].includes(body.action)
              ? prior?.action !== "request"
              : prior?.action !== "approve") ||
          body.items.some(
            (i: any) =>
              !Number.isInteger(i.quantity) ||
              i.quantity < 1 ||
              i.quantity > 2 ||
              (body.action === "inspect" &&
                (i.restockable + i.damaged !== i.quantity ||
                  i.restockable < 0 ||
                  i.damaged < 0)),
          )
        )
          throw new AdminError(409);
        state.events.push({
          id: "mret_" + String(state.events.length).repeat(64),
          request_id: body.request_id,
          action: body.action,
          items: body.items,
          created_at: "2026-12-09T00:00:00Z",
        });
      }
      await writeFile(file, JSON.stringify(state));
      if (orderSave === "uncertain") throw new AdminError(503);
      return { replay: false } as T;
    }
    return {
      orders: [
        {
          id: "order_returnFixture",
          display_id: 504,
          revision,
          lines: [
            {
              line_item_id: "ordli_returnFixture",
              title: "Synthetic return item",
              shipped_quantity: 2,
            },
          ],
          events: state.events,
          restocks: state.restocks,
          partial_refunds: state.partial_refunds || [],
        },
      ],
      restock_execution_enabled: true,
    } as T;
  }
  if (
    path === "/merchant-order-reviews" ||
    path === "/merchant-order-reviews/moor_" + "a".repeat(32) + "/decision"
  ) {
    const file = process.cwd() + "/review-state.json";
    let state = { events: [] as any[], financial: false };
    try {
      state = JSON.parse(await readFile(file, "utf8"));
    } catch {}
    const status =
        state.events.at(-1)?.decision === "withdraw"
          ? "withdrawn"
          : state.events.length
            ? "escalated"
            : "review_required",
      revision = String(state.events.length).repeat(64);
    if (body) {
      if (
        body.password !== "synthetic-owner" ||
        body.revision !== revision ||
        body.confirmation !== "record_review_decision_no_execution" ||
        status === "withdrawn" ||
        (status === "escalated" && body.decision === "escalate") ||
        (state.financial && body.decision === "withdraw")
      )
        throw new AdminError(409);
      state.events.push({
        id: "mrev_" + state.events.length,
        decision: body.decision,
        reason: body.reason,
        created_at: "2026-12-09T00:00:00.000Z",
      });
      await writeFile(file, JSON.stringify(state));
      if (orderSave === "uncertain") throw new AdminError(503);
      return { decision: body.decision, replay: false } as T;
    }
    return {
      orders: [
        {
          id: "order_reviewFixture",
          display_id: 503,
          currency_code: "try",
          financial_command_present: state.financial,
          reviews: [
            {
              id: "moor_" + "a".repeat(32),
              kind: "cancel",
              state: status,
              revision,
              created_at: "2026-12-09T00:00:00.000Z",
              decisions: state.events,
            },
          ],
        },
      ],
    } as T;
  }
  const result = await read(path, body);
  return result as T;
}
const taxPath = () => process.cwd() + "/taxonomy-state.json";
async function taxonomyFixture(body?: any, productId?: string) {
  let state: any;
  try {
    state = JSON.parse(await readFile(taxPath(), "utf8"));
  } catch {
    state = {
      collections: Array.from({ length: 26 }, (_, i) => ({
        id: i ? "pcol_fixture" + i : "pcol_fixture",
        name: i ? "Collection " + i : "Merchant collection",
        handle: "collection-" + i,
        product_count: i ? 0 : 1,
        updated_at: "2026-12-09T00:00:00Z",
      })),
      categories: [
        {
          id: "pcat_fixture",
          name: "Merchant category ıİşğçöü",
          handle: "category",
          description: "Original description",
          parent_category_id: null,
          is_active: true,
          is_internal: false,
          rank: 0,
          product_count: 1,
          child_count: 1,
        },
        {
          id: "pcat_child",
          name: "Child category",
          handle: "child",
          description: "",
          parent_category_id: "pcat_fixture",
          is_active: false,
          is_internal: true,
          rank: 1,
          product_count: 0,
          child_count: 0,
        },
      ],
      revision: "a".repeat(64),
      product: {
        id: "prod_fixture",
        collection_id: "pcol_fixture",
        category_ids: ["pcat_fixture"],
        revision: "a".repeat(64),
      },
      limit: 500,
    };
  }
  if (body) {
    if (
      body.confirm !== true ||
      body.revision !==
        (body.kind === "product" ? state.product.revision : state.revision)
    )
      throw new AdminError(409);
    let history = [];
    try {
      history = JSON.parse(
        await readFile(process.cwd() + "/taxonomy-commands.json", "utf8"),
      );
    } catch {}
    history.push(body);
    await writeFile(
      process.cwd() + "/taxonomy-commands.json",
      JSON.stringify(history),
    );
    if (body.kind === "product") {
      state.product.collection_id = body.collection_id;
      state.product.category_ids = body.category_ids;
    } else {
      const rows =
        body.kind === "category" ? state.categories : state.collections;
      if (body.operation === "create")
        rows.unshift({
          id: body.kind === "category" ? "pcat_created" : "pcol_created",
          name: body.name,
          handle: body.handle,
          description: body.description,
          parent_category_id: body.parent_category_id,
          rank: body.rank,
          is_active: body.is_active,
          is_internal: body.is_internal,
          product_count: 0,
          child_count: 0,
        });
      else if (body.operation === "delete") {
        const row = rows.find((r: any) => r.id === body.id);
        if (
          row.product_count ||
          row.child_count ||
          row.handle !== body.confirm_handle
        )
          throw new AdminError(409);
        rows.splice(rows.indexOf(row), 1);
      } else
        Object.assign(
          rows.find((r: any) => r.id === body.id),
          {
            name: body.name,
            handle: body.handle,
            description: body.description,
            parent_category_id: body.parent_category_id,
            rank: body.rank,
            is_active: body.is_active,
            is_internal: body.is_internal,
          },
        );
    }
    state.revision = String(history.length).padStart(64, "0");
    state.product.revision = state.revision;
    await writeFile(taxPath(), JSON.stringify(state));
    return { id: body.id || "created" };
  }
  return { ...state, product: productId ? state.product : null };
}

async function read(path: string, body?: any): Promise<any> {
  const u = new URL("http://fixture.test" + path),
    p = u.pathname;
  if (p === "/merchant-taxonomy") return taxonomyFixture(body);
  if (p === "/merchant-taxonomy/product/prod_fixture")
    return taxonomyFixture(undefined, "prod_fixture");
  if (
    p === "/merchant-payment-selection" ||
    /^\/payment-gateways\/(stripe|moyasar|iyzico)$/.test(p)
  ) {
    const statePath = process.cwd() + "/payment-lifecycle.json";
    let pay = {
      revision: 1,
      state: "enabled",
      gateway: "stripe",
      environment: "test",
      mode: "test",
      scope: "merchant_checkout",
      selected_draft_revision: 1,
      saved_credentials_in_use: false,
      rotation_available: true,
      draft_revision: 2,
      verification_fresh: false,
      stepup_retry_after_seconds: 0,
    } as any;
    try {
      pay = JSON.parse(await readFile(statePath, "utf8"));
    } catch {}
    const scenario = (await cookies()).get("fixture-payment-mode")?.value;
    if (scenario === "unavailable" && p === "/merchant-payment-selection")
      throw new AdminError(503);
    if (p !== "/merchant-payment-selection")
      return {
        gateway: p.split("/").pop(),
        environment: u.searchParams.get("environment") || "test",
        revision: pay.draft_revision,
        state: "configured",
        draft_only: true,
        activation_allowed: false,
      };
    if (body) {
      if (body.password !== "synthetic-password") throw new AdminError(403);
      await writeFile(
        process.cwd() + "/payment-lifecycle-command.json",
        JSON.stringify(body),
      );
      if (body.operation === "verify") {
        pay.verification_fresh = true;
        await writeFile(statePath, JSON.stringify(pay));
        return {
          gateway: body.gateway,
          environment: "test",
          result: "read_confirmed",
          scope: "account_read_only",
        };
      }
      if (body.revision !== pay.revision) throw new AdminError(409);
      pay.revision++;
      pay.state = body.operation === "disable" ? "disabled" : "enabled";
      pay.selected_draft_revision =
        body.operation === "disable"
          ? pay.selected_draft_revision
          : pay.draft_revision;
      pay.saved_credentials_in_use = pay.state === "enabled";
      pay.rotation_available = false;
      await writeFile(statePath, JSON.stringify(pay));
      if (scenario === "lost") throw new AdminError(503);
    }
    return {
      ...pay,
      gateways: ["stripe", "moyasar", "iyzico"].map((gateway) => ({
        gateway,
        draft_revision: pay.draft_revision,
        configured: true,
        verification: pay.verification_fresh ? "read_confirmed" : "not_checked",
        verification_fresh: pay.verification_fresh,
      })),
    };
  }
  if (p === "/saudi-production") {
    const mode = (await cookies()).get("fixture-production-fiscal")?.value;
    if (mode === "unavailable") throw new AdminError(503);
    if (mode === "disabled")
      return {
        enabled: false,
        submission_enabled: false,
        identities: [],
        invoices: [],
      };
    if (body) {
      if (
        body.password !== "synthetic-password" ||
        body.confirmation !== "production_" + body.operation
      )
        throw new AdminError(403);
      await writeFile(
        process.cwd() + "/production-fiscal-last-command.json",
        JSON.stringify(body),
      );
    }
    return {
      enabled: true,
      submission_enabled: true,
      revision: "a".repeat(64),
      active_version: "zpc_" + "a".repeat(32),
      paused: false,
      identities: [
        {
          version: "zpc_" + "a".repeat(32),
          identity: {
            organization: "Synthetic Saudi Seller",
            common_name: "Synthetic Production EGS",
            vat_number: "310000000000003",
          },
          csr: "-----BEGIN CERTIFICATE REQUEST-----\nU1lOVEhFVElD\n-----END CERTIFICATE REQUEST-----\n",
          fingerprint: Array(32).fill("AA").join(":"),
          active: true,
        },
      ],
      invoices: [
        {
          id: "spi_" + "a".repeat(64),
          source_id: "sod_" + "a".repeat(64),
          number: "SA-0000000001",
          kind: "invoice",
          invoice_type: "standard",
          original_id: null,
          state: mode === "bad" ? "accepted" : "signed",
          attempt_count: 0,
          customer_document_available: false,
        },
        {
          id: "spi_" + "b".repeat(64),
          source_id: "sod_" + "b".repeat(64),
          number: "SA-0000000002",
          kind: "invoice",
          invoice_type: "simplified",
          original_id: null,
          state: "reported",
          attempt_count: 1,
          customer_document_available: true,
        },
        {
          id: "spi_" + "c".repeat(64),
          source_id: "sod_" + "c".repeat(64),
          number: "SA-0000000003",
          kind: "credit_note",
          invoice_type: "standard",
          original_id: "spi_" + "a".repeat(64),
          state: "unconfirmed",
          attempt_count: 1,
          customer_document_available: false,
        },
      ],
    };
  }
  if (p === "/saudi-order-documents") {
    const mode = (await cookies()).get("fixture-fiscal-documents")?.value;
    if (mode === "unavailable") throw new AdminError(503);
    return {
      enabled: mode !== "disabled",
      environment: "test",
      production_issuance_available: false,
      documents:
        mode === "disabled"
          ? []
          : [
              {
                id: "sod_invoice",
                order_id: "order_fiscal",
                kind: "invoice",
                original_id: null,
                state: "test_source_connected",
                reason: "connected_not_issued",
                created_at: "2026-12-01T00:00:00.000Z",
                gross_minor: "2200",
                net_minor: "1913",
                tax_minor: "287",
                currency: "sar",
              },
              {
                id: "sod_credit",
                order_id: "order_fiscal",
                kind: "credit_note",
                original_id: "sod_invoice",
                state: "test_source_connected",
                reason: "connected_not_issued",
                created_at: "2026-12-02T00:00:00.000Z",
                gross_minor: "2200",
                net_minor: "1913",
                tax_minor: "287",
                currency: "sar",
              },
              {
                id: "sod_review",
                order_id: "order_review",
                kind: "invoice",
                original_id: null,
                state: "review_required",
                reason: "unsupported_vat_category",
                created_at: "2026-12-01T00:00:00.000Z",
                gross_minor: null,
                net_minor: null,
                tax_minor: null,
                currency: "sar",
              },
            ],
    };
  }
  if (p === "/saudi-fiscal-onboarding") {
    const statePath = process.cwd() + "/fiscal-setup.json";
    let setup = {
      environment: "simulation",
      production_ready: false,
      enrollment_enabled: true,
      identities: [],
    } as any;
    try {
      setup = JSON.parse(await readFile(statePath, "utf8"));
    } catch {}
    const mode = (await cookies()).get("fixture-fiscal-mode")?.value;
    if (mode === "unavailable") throw new AdminError(503);
    if (body) {
      if (body.password !== "synthetic-password") throw new AdminError(403);
      await writeFile(
        process.cwd() + "/fiscal-last-command.json",
        JSON.stringify(body),
      );
      if (body.operation === "prepare")
        setup.identities.push({
          version: "zic_" + body.key,
          identity: body.identity,
          retired: false,
          state: "not_started",
          reconciliation_required: false,
        });
      else {
        const item = setup.identities.find(
          (i: any) => i.version === body.version,
        );
        if (!item) throw new AdminError(409);
        if (body.operation === "retire") item.retired = true;
        else {
          item.state =
            mode === "lost" ? "unconfirmed" : "issued_pending_validation";
          item.reconciliation_required = mode === "lost";
        }
      }
      await writeFile(statePath, JSON.stringify(setup));
      if (mode === "lost") throw new AdminError(503);
    }
    return setup;
  }
  if (body) {
    if (p === "/brand-settings") return { revision };
    if (p === "/blog-posts/fixture" || p.startsWith("/blog-posts"))
      return { post: { id: "post_fixture", draft, revision, published: null } };
    return {};
  }
  if (p === "/brand-settings")
    return {
      revision,
      settings: {
        name_en: "Original Store",
        name_ar: "المتجر",
        description_en: "Original description",
        description_ar: "وصف",
        logo: "/bubbles/icon.png",
        favicon: "/bubbles/icon.png",
        default_locale: "en",
        locales: "en,ar",
        foam: "#FCFDFD",
        aqua: "#E3F4F1",
        mint: "#0E6251",
        periwinkle: "#555588",
        apricot: "#FAAC70",
        ink: "#123C42",
      },
    };
  if (p === "/products") {
    const scenario = (await cookies()).get("fixture-list-case")?.value;
    const count = scenario === "empty" ? 0 : scenario === "paging" ? 45 : 1,
      offset = Number(u.searchParams.get("offset") || 0);
    return {
      products:
        offset >= count
          ? []
          : scenario === "paging"
            ? Array.from({ length: Math.min(20, count - offset) }, (_, i) => ({
                ...product,
                id: i === 0 ? "prod_fixture" : `prod_fixture${offset + i}`,
              }))
            : [product],
      count,
    };
  }
  if (p === "/products/prod_fixture") return { product };
  if (p.endsWith("/commerce-setup"))
    return {
      revision,
      currency: "usd",
      profiles: [{ id: "sp_fixture", name: "Merchant shipping" }],
      profile_id: "sp_fixture",
      checks: [
        { code: "market", pass: true },
        { code: "content", pass: true },
      ],
      variant_checks: [
        {
          id: "variant_fixture",
          title: "100 g",
          base_price: true,
          stock_available: true,
          inventory_mode: "tracked",
          available_quantity: 1232,
        },
      ],
    };
  if (p === "/installation-setup") {
    const scenario = (await cookies()).get("fixture-setup")?.value;
    if (scenario === "malformed")
      return { steps: [{ id: "branding", state: "configured" }] };
    if (scenario === "configured")
      return {
        steps: ["branding", "commerce", "shipping", "catalog"].map((id) => ({
          id,
          state: "configured",
        })),
        deployment_accepted: false,
      };
    return {
      steps: [
        { id: "branding", state: "configured" },
        { id: "commerce", state: "needs_setup" },
        { id: "shipping", state: "unavailable" },
        { id: "catalog", state: "needs_setup" },
      ],
      deployment_accepted: false,
    };
  }
  if (p === "/merchant-analytics")
    return {
      accounting: {
        generated_at: "2026-12-09T12:00:00.000Z",
        count: 35,
        summary: [["usd", "35", "875", "787.5", "787.5", "87.5"]],
      },
      movements: {
        generated_at: "2026-12-09T12:00:00.001Z",
        count: 3,
        summary: [["usd", "2", "1", "45", "5", "40"]],
      },
      daily: Array.from({ length: 35 }, (_, i) => ({
        date: new Date(Date.UTC(2026, 10, i + 1)).toISOString().slice(0, 10),
        currency: "usd",
        orders: 1,
        totals: ["25", "22.5", "22.5", "2.5"],
      })),
      statuses: [{ status: "pending", count: 35 }],
      range: {
        timezone: "Europe/Istanbul",
        from: "2026-11-01",
        to: "2026-12-05",
      },
    };
  if (p === "/promotions") {
    const scenario = (await cookies()).get("fixture-list-case")?.value;
    const offset = Number(u.searchParams.get("offset") || 0);
    if (scenario === "empty" || offset >= (scenario === "paging" ? 45 : 1))
      return {
        promotions: [],
        count: scenario === "empty" ? 0 : scenario === "paging" ? 45 : 1,
      };
    return {
      promotions: [
        {
          id: "promo_fixture",
          code: "SUMMER",
          type: "standard",
          status: "draft",
          is_automatic: false,
          is_tax_inclusive: false,
          limit: null,
          used: 0,
          updated_at: "2026-12-09T00:00:00Z",
          campaign: {
            id: "procamp_fixture",
            campaign_identifier: "offer-window-" + "a".repeat(32),
            starts_at: "2026-12-09T10:00:00.000Z",
            ends_at: "2026-12-10T10:00:00.000Z",
            updated_at: "2026-12-09T00:00:00Z",
            budget: null,
          },
          rules: [],
          application_method: {
            type: "percentage",
            target_type: "order",
            allocation: "across",
            value: 10,
          },
        },
      ],
      count: scenario === "paging" ? 45 : 1,
    };
  }
  if (p === "/storefront-content")
    return {
      draft: {
        home_title_en: "Merchant heading",
        home_title_ar: "عنوان التاجر",
        hero_description_en: "Original English content",
        hero_description_ar: "نص التاجر",
      },
      revision,
    };
  if (p === "/media-library")
    return {
      assets: [
        {
          id: "media_fixture",
          url: "/bubbles/icon.png",
          alt_en: "Merchant image description",
          alt_ar: "وصف صورة التاجر",
          width: 64,
          height: 64,
          bytes: 1024,
        },
      ],
      revision,
    };
  if (p === "/commerce-settings")
    return {
      revision,
      effective: { region_id: "reg_fixture", currency_code: "usd" },
      default_currency: "usd",
      supported_currencies: [
        { currency_code: "usd", is_default: true },
        { currency_code: "try", is_default: false },
      ],
      currency_preferences: [
        {
          id: "curpref_fixture",
          currency_code: "usd",
          is_tax_inclusive: false,
        },
      ],
      regions: [
        {
          id: "reg_fixture",
          name: "Merchant market",
          currency_code: "usd",
          automatic_taxes: true,
          is_tax_inclusive: false,
          countries: [{ iso_2: "tr", display_name: "Türkiye" }],
        },
      ],
      tax_regions: [
        {
          id: "taxreg_fixture",
          country_code: "tr",
          province_code: null,
          parent_id: null,
          provider_id: "system",
          tax_rates: [
            {
              id: "txr_fixture",
              name: "Merchant tax",
              code: "VAT",
              rate: 20,
              is_default: true,
              is_combinable: false,
              rules: [],
            },
          ],
        },
      ],
      currencies: [
        { code: "usd", name: "US Dollar" },
        { code: "try", name: "Turkish Lira" },
      ],
      countries: [
        { code: "tr", name: "Türkiye", region_id: "reg_fixture" },
        { code: "sa", name: "Saudi Arabia", region_id: null },
      ],
    };
  if (p === "/shipping-setup")
    return {
      revision,
      channel_id: "sc_fixture",
      currencies: ["usd", "try"],
      countries: [{ code: "tr", name: "Türkiye" }],
      profiles: [{ id: "sp_fixture", name: "Merchant profile" }],
      locations: [
        {
          id: "sloc_fixture",
          name: "İstanbul depo",
          sales_channels: [{ id: "sc_fixture" }],
          fulfillment_providers: [{ id: "manual_manual" }],
          fulfillment_sets: [
            {
              id: "fset_fixture",
              name: "Merchant shipping",
              type: "shipping",
              service_zones: [
                {
                  id: "zone_fixture",
                  name: "Türkiye",
                  geo_zones: [{ type: "country", country_code: "tr" }],
                },
              ],
            },
          ],
        },
      ],
      options: [
        {
          id: "so_fixture",
          name: "Merchant shipping",
          shipping_profile_id: "sp_fixture",
          service_zone_id: "zone_fixture",
          price_type: "flat",
          provider_id: "manual_manual",
          editable: true,
          rules: [],
          prices: [{ currency_code: "usd", amount: 5 }],
        },
      ],
    };
  if (p === "/blog-posts") {
    if (u.searchParams.has("id"))
      return { post: { draft, revision, published: null } };
    const scenario = (await cookies()).get("fixture-list-case")?.value;
    const count = scenario === "empty" ? 0 : scenario === "paging" ? 45 : 1,
      offset = Number(u.searchParams.get("offset") || 0);
    return {
      posts:
        offset >= count
          ? []
          : [
              {
                id: "post_fixture",
                draft,
                published: null,
                published_at: null,
              },
            ],
      count,
    };
  }
  if (p === "/merchant-customers") {
    const scenario = (await cookies()).get("fixture-list-case")?.value;
    const count = scenario === "empty" ? 0 : scenario === "paging" ? 60 : 1,
      offset = Number(u.searchParams.get("offset") || 0);
    return {
      customers:
        offset >= count
          ? []
          : scenario === "paging"
            ? Array.from({ length: Math.min(25, count - offset) }, (_, i) => ({
                ...customer,
                id: i === 0 ? "cus_fixture" : `cus_fixture${offset + i}`,
              }))
            : [customer],
      count,
      offset,
      limit: 25,
      filters: {
        q: u.searchParams.get("q") || "",
        account: u.searchParams.get("account") || "all",
        offset,
      },
    };
  }
  if (p === "/merchant-customers/cus_fixture")
    return {
      customer,
      addresses: {
        items: [
          {
            id: "addr_fixture",
            address_name: "Ev",
            first_name: "Çağrı",
            last_name: "Şen",
            address_1: "İstiklal Caddesi",
            city: "İstanbul",
            country_code: "tr",
            is_default_shipping: true,
            is_default_billing: true,
          },
        ],
        count: 1,
        offset: 0,
        limit: 25,
      },
      orders: {
        items: [
          {
            id: "order_fixture",
            display_id: 42,
            status: "pending",
            created_at: "2026-12-09T00:00:00Z",
            currency_code: "usd",
            accounting: {
              current_order_total: "10.01",
              paid_total: "10.01",
              refunded_total: "0",
            },
          },
        ],
        count: 1,
        offset: 0,
        limit: 20,
      },
    };
  if (p === "/merchant-order-operations")
    return {
      orders: [
        {
          order_id: "order_fixture",
          display_id: 42,
          currency_code: "usd",
          revision,
          lifecycle_state: "pending",
          operations: [],
        },
      ],
      execution_enabled: true,
    };
  if (p === "/merchant-order-refunds")
    return {
      orders: [
        {
          id: "order_fixture",
          display_id: 42,
          amount: "10.01",
          currency_code: "usd",
          provider_id: "stripe",
          status: "completed",
          shipped: false,
          revision,
          refund: null,
        },
      ],
    };
  if (p === "/order-emails")
    return {
      enabled: true,
      shipment_enabled: true,
      native_enabled: true,
      refund_enabled: true,
      provider: "brevo",
      deliveries: [
        {
          order_id: "order_fixture",
          kind: "paid-v1",
          state: "accepted",
          created_at: "2026-12-09T00:00:00Z",
          accepted_at: "2026-12-09T00:01:00Z",
        },
      ],
    };
  if (p === "/merchant-security") return { email_verified: false };
  if (p === "/product-imports")
    return {
      jobs: [
        {
          id: "imp_" + "a".repeat(32),
          state: "invalid",
          created_at: "2026-12-09T00:00:00Z",
        },
      ],
    };
  if (p === "/product-imports/imp_" + "a".repeat(32))
    return {
      job: {
        id: "imp_" + "a".repeat(32),
        state: "invalid",
        preview_hash: "b".repeat(64),
        created_at: "2026-12-09T00:00:00Z",
        expires_at: "2026-12-10T00:00:00Z",
        setup: { location_name: "İstanbul depo", currencies: ["usd", "try"] },
        product_count: 1,
        rows: [
          {
            line: 2,
            handle: "cilek",
            sku: "ÇİLEK",
            title_tr: "Çilek sabunu ıİşğçöü",
            price: "7.50",
            currency_code: "usd",
            stock_quantity: "3",
            errors: ["duplicate_sku"],
          },
        ],
        items: [{ handle: "cilek", state: "rejected", code: "duplicate_sku" }],
      },
    };
  if (p === "/merchant-report-jobs")
    return {
      jobs: [
        {
          id: "rpt_" + "c".repeat(32),
          state: "complete",
          created_at: "2026-12-09T00:00:00Z",
          expires_at: "2099-01-01T00:00:00Z",
          snapshot_at: "2026-12-09T00:01:00Z",
          row_count: 2,
          filters: {
            dataset: "movements",
            format: "csv",
            timezone: "Europe/Istanbul",
            from: "2026-12-01",
            to: "2026-12-09",
          },
        },
      ],
    };
  if (p === "/payment-setup")
    return {
      providers: [
        {
          id: "stripe",
          name: "Stripe",
          implementation: "native_scaffold",
          credentials: [{ name: "STRIPE_API_KEY", present: false }],
        },
      ],
      methods: ["Apple Pay"],
      nowpayments_configuration: {
        activation_allowed: false,
        verification: "pending",
        configuration: [{ name: "NOWPAYMENTS_API_KEY", present: false }],
        issues: [{ code: "release_gate_closed" }],
      },
    };
  if (p === "/payment-connection")
    return {
      revision: 1,
      api_key_check: "confirmed",
      provider_probe_available: true,
      credential_present: false,
      state: "draft",
      draft_only: true,
      activation_allowed: false,
    };
  if (p === "/nowpayments-activation")
    return { revision: 1, state: "inactive" };
  if (p.startsWith("/merchant-gateway-drafts"))
    return {
      revision: 1,
      state: "draft",
      credential_present: false,
      environment: u.searchParams.get("environment") || "test",
    };
  if (p === "/payment-activity")
    return {
      recovery_available: false,
      count: 1,
      notifications_truncated: false,
      observations_truncated: false,
      attempts: [
        {
          id: "attempt_fixture",
          revision,
          provider: "nowpayments",
          reference: "merchant-order-42",
          amount_minor: "1001",
          currency: "usd",
          pay_currency: "btc",
          state: "ready",
          created_at: "2026-12-09T00:00:00Z",
          recovered_at: null,
        },
      ],
      notifications: [
        {
          id: "ipn_fixture",
          attempt_id: "attempt_fixture",
          payment_status: "waiting",
          state: "pending",
          attempts: 1,
          last_code: null,
          next_attempt_at: null,
          created_at: "2026-12-09T00:00:00Z",
        },
      ],
      observations: [],
    };
  if (p === "/checkout-completions")
    return {
      enabled: true,
      has_more: false,
      completions: [
        {
          id: "completion_fixture",
          cart_id: "cart_fixture",
          session_id: "session_fixture",
          state: "finished",
          order_recorded: true,
          barrier_occupied: false,
          deleted: false,
          created_at: "2026-12-09T00:00:00Z",
          updated_at: "2026-12-09T00:01:00Z",
        },
      ],
    };
  throw new AdminError(404);
}
export async function productForMerchant() {
  return product;
}
export function validProductId(id: string) {
  return /^prod_[A-Za-z0-9]+$/.test(id);
}
export async function getProduct(id: string): Promise<AdminProduct> {
  if (!validProductId(id)) throw new AdminError(404);
  try {
    const saved = JSON.parse(
      await readFile(process.cwd() + "/product-editor-state.json", "utf8"),
    );
    if (saved.id === id) return saved;
  } catch {}
  return product;
}
