import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

type Row = Record<string, any>;
type Fraction = { n: bigint; d: bigint };
export class SaudiSourceReview extends Error {
  constructor(public readonly reason: string) {
    super("Saudi document source requires review");
  }
}
function fail(reason: string): never {
  throw new SaudiSourceReview(reason);
}
const obj = (v: unknown): Row =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Row)
    : fail("source_shape");
function list(v: unknown, max = 101): Row[] {
  if (!Array.isArray(v) || v.length > max) return fail("source_bounds");
  return v.map(obj);
}
function dec(v: unknown): Fraction {
  const s = typeof v === "number" && Number.isFinite(v) ? String(v) : v;
  if (
    typeof s !== "string" ||
    !/^(-?)(0|[1-9][0-9]{0,15})(\.[0-9]{1,20})?$/.test(s)
  )
    return fail("amount_precision");
  const negative = s[0] === "-",
    text = negative ? s.slice(1) : s,
    [whole, part = ""] = text.split(".");
  return {
    n: BigInt(whole + part) * (negative ? -1n : 1n),
    d: 10n ** BigInt(part.length),
  };
}
const add = (a: Fraction, b: Fraction): Fraction => ({
  n: a.n * b.d + b.n * a.d,
  d: a.d * b.d,
});
const mul = (a: Fraction, b: Fraction): Fraction => ({
  n: a.n * b.n,
  d: a.d * b.d,
});
const equal = (a: Fraction, b: Fraction) => a.n * b.d === b.n * a.d;
function exact(v: unknown, raw: unknown): Fraction {
  const a = dec(v);
  if (raw !== undefined && raw !== null && !equal(a, dec(obj(raw).value)))
    fail("native_raw_amount_mismatch");
  return a;
}
function minorFraction(f: Fraction): Fraction {
  return mul(f, { n: 100n, d: 1n });
}
function minor(v: unknown, raw?: unknown): bigint {
  const f = minorFraction(exact(v, raw));
  if (f.n < 0n || f.n % f.d !== 0n || f.n / f.d > 9007199254740991n)
    fail("non_exact_minor_units");
  return f.n / f.d;
}
function units(v: unknown, raw?: unknown): number {
  const f = exact(v, raw);
  if (f.n <= 0n || f.n % f.d !== 0n || f.n / f.d > 1000000n)
    fail("quantity_precision");
  return Number(f.n / f.d);
}
function id(v: unknown, prefix: string) {
  if (
    typeof v !== "string" ||
    !new RegExp(`^${prefix}_[A-Za-z0-9_]{1,100}$`).test(v)
  )
    return fail("native_reference");
  return v;
}
function text(v: unknown, max = 500) {
  if (
    typeof v !== "string" ||
    !v.trim() ||
    v.length > max ||
    /[\x00-\x1f\x7f]/.test(v)
  )
    return fail("native_description");
  return v;
}
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
const documentId = (eventId: string) =>
  "sod_" +
  createHash("sha256")
    .update("saudi-order-document-v1:" + eventId)
    .digest("hex");
export type SaudiNativeComponent = {
  id: string;
  description: string;
  quantity: number;
  gross_minor: string;
  net_minor: string;
  tax_minor: string;
};
export type SaudiConnectedDocument = {
  schema: 1;
  purpose: "native_order_document_source_not_issued";
  kind: "invoice" | "credit_note";
  order_id: string;
  payment_id: string;
  currency: "sar";
  occurred_at: string;
  original_id?: string;
  refund_id?: string;
  components: SaudiNativeComponent[];
  gross_minor: string;
  net_minor: string;
  tax_minor: string;
  allocation_policy: "original_capture_largest_remainder_v1";
  buyer_address: Row | null;
};
function component(v: Row, shipping = false) {
  const q = shipping ? 1 : units(v.quantity, v.raw_quantity),
    price = exact(
      shipping ? v.amount : v.unit_price,
      shipping ? v.raw_amount : v.raw_unit_price,
    );
  if (v.deleted_at || price.n < 0n)
    return fail("deleted_or_negative_component");
  const rates = list(v.tax_lines, 100);
  let rate: Fraction = { n: 0n, d: 1n };
  for (const r of rates) rate = add(rate, exact(r.rate, r.raw_rate));
  const free = price.n === 0n;
  if (!equal(rate, { n: 15n, d: 1n }) && !(free && rate.n === 0n))
    return fail("unsupported_vat_category");
  const factor = { n: 115n, d: 100n };
  let gross = mul(price, { n: BigInt(q), d: 1n });
  if (v.is_tax_inclusive !== true) gross = mul(gross, factor);
  for (const adjustment of list(v.adjustments, 100)) {
    let amount = exact(adjustment.amount, adjustment.raw_amount);
    if (amount.n < 0n) return fail("negative_discount");
    if (adjustment.is_tax_inclusive !== true) amount = mul(amount, factor);
    gross = add(gross, { n: -amount.n, d: amount.d });
  }
  if (gross.n < 0n) return fail("discount_exceeds_component");
  return {
    id: shipping ? "shipping" : "item:" + id(v.id, "ordli"),
    description: text(v.title),
    quantity: q,
    raw: minorFraction(gross),
  };
}
function integerMinor(v: unknown) {
  if (
    typeof v !== "string" ||
    !/^(0|[1-9][0-9]{0,15})$/.test(v) ||
    BigInt(v) > 9007199254740991n
  )
    return fail("refund_allocation_precision");
  return BigInt(v);
}
function sum(
  rows: SaudiNativeComponent[],
  field: "gross_minor" | "net_minor" | "tax_minor",
) {
  return rows.reduce((s, r) => s + BigInt(r[field]), 0n).toString();
}
/** Inert immutable native evidence only. No caller-supplied prices, tax rates, shipping refund or paid flag. */
export function projectSaudiNativeInvoice(
  raw: unknown,
  installation: string,
  environment: "test" | "production",
): SaudiConnectedDocument {
  const source = obj(raw),
    o = obj(source.order),
    p = obj(source.payment),
    pc = obj(source.collection),
    pin = obj(source.pin);
  if (
    source.schema !== 1 ||
    o.version !== 1 ||
    o.deleted_at ||
    o.is_draft_order ||
    o.currency_code !== "sar"
  )
    return fail("unsupported_native_order");
  const oid = id(o.id, "order"),
    pid = id(p.id, "pay");
  if (
    pin.installation_id !== installation ||
    pin.environment !== (environment === "production" ? "live" : "test") ||
    pin.session_id !== p.payment_session_id ||
    pin.currency !== "sar" ||
    p.currency_code !== "sar" ||
    pc.currency_code !== "sar" ||
    p.payment_collection_id !== pc.id ||
    !["pp_stripe_stripe", "pp_moyasar_moyasar", "pp_iyzico_iyzico"].includes(
      p.provider_id,
    ) ||
    p.provider_id !== `pp_${pin.gateway}_${pin.gateway}`
  )
    return fail("payment_environment_or_account_mismatch");
  if (
    !p.captured_at ||
    p.deleted_at ||
    p.canceled_at ||
    pc.deleted_at ||
    pc.status !== "completed" ||
    source.payment_count !== 1 ||
    source.collection_orders !== 1
  )
    return fail("capture_not_accounted");
  const gross = minor(p.amount, p.raw_amount);
  if (gross <= 0n || String(pin.amount_minor) !== gross.toString())
    return fail("capture_pin_amount_mismatch");
  for (const field of ["amount", "authorized_amount", "captured_amount"])
    if (minor(pc[field], pc["raw_" + field]) !== gross)
      return fail("collection_amount_mismatch");
  const links = list(source.links);
  if (
    links.length !== 1 ||
    links[0].deleted_at ||
    links[0].order_id !== oid ||
    links[0].payment_collection_id !== pc.id
  )
    return fail("shared_payment_collection");
  const captures = list(source.captures),
    txs = list(source.capture_transactions);
  if (!captures.length || captures.length !== txs.length)
    return fail("capture_accounting_mismatch");
  let paid = 0n;
  const seen = new Set<string>();
  for (const c of captures) {
    const cid = id(c.id, "capt"),
      amount = minor(c.amount, c.raw_amount);
    if (seen.has(cid) || c.deleted_at || c.payment_id !== pid || amount <= 0n)
      return fail("capture_accounting_mismatch");
    seen.add(cid);
    paid += amount;
    const matches = txs.filter(
      (t) => t.reference === "capture" && t.reference_id === cid,
    );
    if (matches.length !== 1) return fail("capture_accounting_mismatch");
    const t = matches[0];
    if (
      t.order_id !== oid ||
      t.deleted_at ||
      t.currency_code !== "sar" ||
      t.version !== 1 ||
      minor(t.amount, t.raw_amount) !== amount
    )
      return fail("capture_accounting_mismatch");
  }
  if (paid !== gross) return fail("partial_capture");
  if (
    obj(source.shipping_address).country_code?.toLowerCase() !== "sa" ||
    list(source.credit_lines).length
  )
    return fail("unsupported_market_or_prior_credit");
  const summary = obj(source.summary);
  if (
    minor(summary.original_order_total, summary.raw_original_order_total) !==
      gross ||
    minor(summary.paid_total, summary.raw_paid_total) !== gross
  )
    return fail("original_order_total_mismatch");
  const lines = list(source.lines, 100).map((v) => component(v));
  if (!lines.length) return fail("empty_invoice");
  const shipping = list(source.shipping, 20).map((v) => component(v, true));
  if (shipping.length) {
    let rawShipping = { n: 0n, d: 1n };
    for (const s of shipping) rawShipping = add(rawShipping, s.raw);
    lines.push({
      id: "shipping",
      description: shipping
        .map((s) => s.description)
        .join(" / ")
        .slice(0, 500),
      quantity: 1,
      raw: rawShipping,
    });
  }
  const componentIds = new Set(lines.map((l) => l.id));
  if (componentIds.size !== lines.length)
    return fail("duplicate_native_component");
  let total = { n: 0n, d: 1n },
    floorTotal = 0n;
  for (const l of lines) {
    total = add(total, l.raw);
    floorTotal += l.raw.n / l.raw.d;
  }
  if (!equal(total, { n: gross, d: 1n }))
    return fail("original_components_do_not_equal_capture");
  const pennies = gross - floorTotal;
  if (pennies < 0n || pennies >= BigInt(lines.length))
    return fail("component_rounding_mismatch");
  const ranked = [...lines].sort((a, b) => {
    const ar = a.raw.n % a.raw.d,
      br = b.raw.n % b.raw.d,
      cmp = ar * b.raw.d - br * a.raw.d;
    return cmp === 0n
      ? a.id < b.id
        ? -1
        : a.id > b.id
          ? 1
          : 0
      : cmp > 0n
        ? -1
        : 1;
  });
  const components = ranked
    .map((l, index) => {
      const g = l.raw.n / l.raw.d + (BigInt(index) < pennies ? 1n : 0n);
      const net = (g * 100n + 57n) / 115n;
      return {
        id: l.id,
        description: l.description,
        quantity: l.quantity,
        gross_minor: g.toString(),
        net_minor: net.toString(),
        tax_minor: (g - net).toString(),
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const occurred = new Date(p.captured_at);
  if (!Number.isFinite(occurred.getTime())) return fail("capture_timestamp");
  return {
    schema: 1,
    purpose: "native_order_document_source_not_issued",
    kind: "invoice",
    order_id: oid,
    payment_id: pid,
    currency: "sar",
    occurred_at: occurred.toISOString(),
    components,
    gross_minor: sum(components, "gross_minor"),
    net_minor: sum(components, "net_minor"),
    tax_minor: sum(components, "tax_minor"),
    allocation_policy: "original_capture_largest_remainder_v1",
    buyer_address: source.billing_address ?? source.shipping_address,
  };
}
export function projectSaudiNativeCredit(
  raw: unknown,
  original: SaudiConnectedDocument,
  originalId: string,
  previous: SaudiConnectedDocument[],
): SaudiConnectedDocument {
  const s = obj(raw),
    r = obj(s.refund),
    t = obj(s.transaction);
  if (
    s.schema !== 1 ||
    original.kind !== "invoice" ||
    original.currency !== "sar" ||
    r.status !== "succeeded" ||
    r.deleted_at ||
    r.payment_id !== original.payment_id ||
    t.order_id !== original.order_id ||
    t.reference !== "refund" ||
    t.reference_id !== r.id ||
    t.currency_code !== "sar" ||
    t.deleted_at ||
    t.version !== 1
  )
    return fail("refund_not_accounted");
  const rid = id(r.id, "ref"),
    gross = minor(r.amount, r.raw_amount),
    tr = exact(t.amount, t.raw_amount);
  if (gross <= 0n || !equal(minorFraction(tr), { n: -gross, d: 1n }))
    return fail("refund_transaction_mismatch");
  if (
    previous.some(
      (c) =>
        c.refund_id === rid ||
        c.original_id !== originalId ||
        c.order_id !== original.order_id ||
        c.payment_id !== original.payment_id,
    )
  )
    return fail("credit_history_mismatch");
  const prior = new Map<
    string,
    { q: number; g: bigint; n: bigint; t: bigint }
  >();
  for (const c of previous)
    for (const line of c.components) {
      const p = prior.get(line.id) ?? { q: 0, g: 0n, n: 0n, t: 0n };
      p.q += line.quantity;
      p.g += BigInt(line.gross_minor);
      p.n += BigInt(line.net_minor);
      p.t += BigInt(line.tax_minor);
      prior.set(line.id, p);
    }
  const partial = s.partial ? obj(s.partial) : null,
    full = s.full_refund ? obj(s.full_refund) : null;
  if (!!partial === !!full) return fail("refund_allocation_unavailable");
  const command = partial ?? full!;
  if (
    command.order_id !== original.order_id ||
    obj(command.effect).id !== rid ||
    minor(command.amount) !== gross ||
    minor(obj(command.effect).amount, obj(command.effect).raw_amount) !== gross
  )
    return fail("refund_allocation_mismatch");
  const selected = partial
    ? list(partial.items, 100).map((i) => ({
        id: "item:" + id(i.line_item_id, "ordli"),
        q: units(i.quantity),
        g: integerMinor(i.amount_minor),
      }))
    : original.components.map((l) => ({
        id: l.id,
        q: l.quantity,
        g: BigInt(l.gross_minor),
      }));
  if (partial && minor(partial.shipping_amount) > 0n)
    selected.push({ id: "shipping", q: 1, g: minor(partial.shipping_amount) });
  if (
    new Set(selected.map((l) => l.id)).size !== selected.length ||
    !selected.length
  )
    return fail("duplicate_refund_component");
  const components = selected
    .map((i) => {
      const l = original.components.find((l) => l.id === i.id),
        p = prior.get(i.id) ?? { q: 0, g: 0n, n: 0n, t: 0n };
      if (!l || i.g < 0n || p.q + i.q > l.quantity)
        return fail("credit_exceeds_original_units");
      const g = BigInt(l.gross_minor),
        n = BigInt(l.net_minor),
        tax = BigInt(l.tax_minor),
        q = BigInt(l.quantity),
        used = BigInt(p.q);
      if (
        p.g !== (g * used) / q ||
        p.n !== (g === 0n ? 0n : (n * p.g) / g) ||
        p.t !== p.g - p.n ||
        i.g !== (g * (used + BigInt(i.q))) / q - p.g
      )
        return fail("credit_prefix_allocation_mismatch");
      const newNet = g === 0n ? 0n : (n * (p.g + i.g)) / g,
        creditNet = newNet - p.n,
        creditTax = i.g - creditNet;
      if (
        creditNet < 0n ||
        creditTax < 0n ||
        p.n + creditNet > n ||
        p.t + creditTax > tax
      )
        return fail("credit_exceeds_original_tax");
      return {
        ...l,
        quantity: i.q,
        gross_minor: i.g.toString(),
        net_minor: creditNet.toString(),
        tax_minor: creditTax.toString(),
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  if (
    BigInt(sum(components, "gross_minor")) !== gross ||
    previous.reduce((a, c) => a + BigInt(c.gross_minor), 0n) + gross >
      BigInt(original.gross_minor)
  )
    return fail("credit_exceeds_original_payment");
  const occurred = new Date(r.created_at);
  if (!Number.isFinite(occurred.getTime())) return fail("refund_timestamp");
  return {
    ...original,
    kind: "credit_note",
    original_id: originalId,
    refund_id: rid,
    occurred_at: occurred.toISOString(),
    components,
    gross_minor: sum(components, "gross_minor"),
    net_minor: sum(components, "net_minor"),
    tax_minor: sum(components, "tax_minor"),
  };
}
export function saudiOrderDocumentConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    env.SAUDI_ORDER_DOCUMENTS_ENABLED !== undefined &&
    !["true", "false"].includes(env.SAUDI_ORDER_DOCUMENTS_ENABLED)
  )
    throw Error("Invalid Saudi order connection flag");
  if (env.SAUDI_ORDER_DOCUMENTS_ENABLED !== "true") return null;
  const installation = env.PAYMENT_INSTALLATION_ID ?? "",
    environment = env.SAUDI_ORDER_DOCUMENTS_ENVIRONMENT ?? "production",
    since = env.SAUDI_ORDER_DOCUMENTS_START_AT ?? "";
  if (
    !/^[A-Za-z0-9_-]{1,100}$/.test(installation) ||
    !["test", "production"].includes(environment) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
    !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString() !== since
  )
    throw Error(
      "Explicit Saudi source installation/environment/cutoff required",
    );
  return {
    installation,
    environment: environment as "test" | "production",
    since,
  };
}
/** Local-only durable connection. Never dispatches authority I/O or promotes simulation artifacts. */
export async function connectNextSaudiOrderDocument(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const config = saudiOrderDocumentConfiguration(env);
  if (!config) return { state: "disabled" as const };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s';select pg_advisory_xact_lock(76124101)",
    );
    const event = await trx("saudi_native_fiscal_event as e")
      .where("e.installation_id", config.installation)
      .where(
        "e.payment_environment",
        config.environment === "production" ? "live" : "test",
      )
      .where("e.created_at", ">=", config.since)
      .whereNotExists(
        trx("saudi_order_document as d")
          .select(trx.raw("1"))
          .whereRaw("d.event_id=e.id"),
      )
      .select("e.*")
      .orderByRaw("case when e.kind='invoice' then 0 else 1 end")
      .orderBy("e.created_at")
      .orderBy("e.id")
      .forUpdate("e")
      .first();
    if (!event) return { state: "idle" as const };
    let document: SaudiConnectedDocument | null = null,
      reason = "connected_not_issued",
      originalId: string | null = null;
    try {
      if (event.kind === "invoice") {
        document = projectSaudiNativeInvoice(
          event.source,
          config.installation,
          config.environment,
        );
        if (
          document.order_id !== event.order_id ||
          event.reference_id !== event.order_id
        )
          fail("event_reference_mismatch");
      } else {
        const original = await trx("saudi_order_document")
          .where({
            installation_id: config.installation,
            environment: config.environment,
            order_id: event.order_id,
            kind: "invoice",
          })
          .first();
        if (!original?.document || original.state === "review_required")
          fail("original_document_unavailable");
        originalId = original.id;
        if (digest(event.source.original_source) !== original.source_digest)
          fail("original_source_binding_mismatch");
        const prior = await trx("saudi_order_document")
          .where({ original_id: original.id })
          .orderBy("created_at")
          .orderBy("id")
          .limit(101);
        if (
          prior.length >= 100 ||
          prior.some((r) => r.state === "review_required" || !r.document)
        )
          fail("credit_history_requires_review");
        document = projectSaudiNativeCredit(
          event.source,
          original.document,
          original.id,
          prior.map((r) => r.document),
        );
        if (document.refund_id !== event.reference_id)
          fail("event_reference_mismatch");
      }
    } catch (error) {
      if (!(error instanceof SaudiSourceReview)) throw error;
      reason = error.reason;
      document = null;
    }
    const state = document
      ? config.environment === "production"
        ? "awaiting_production_issuer"
        : "test_source_connected"
      : "review_required";
    const saved = {
      id: documentId(event.id),
      event_id: event.id,
      installation_id: config.installation,
      environment: config.environment,
      order_id: event.order_id,
      kind: event.kind,
      original_id: originalId,
      state,
      reason,
      source_digest: digest(event.source),
      document: document ? JSON.stringify(document) : null,
    };
    await trx("saudi_order_document").insert(saved);
    return { state, id: saved.id, kind: event.kind, reason };
  });
}
export async function readSaudiOrderDocuments(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const config = saudiOrderDocumentConfiguration(env);
  if (!config)
    return {
      enabled: false,
      documents: [],
      production_issuance_available: false,
    };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const rows = await db("saudi_order_document")
    .where({
      installation_id: config.installation,
      environment: config.environment,
    })
    .select(
      "id",
      "order_id",
      "kind",
      "original_id",
      "state",
      "reason",
      "created_at",
      "document",
    )
    .orderBy("created_at", "desc")
    .orderBy("id")
    .limit(100);
  let productionAvailable = false;
  if (
    env.SAUDI_PRODUCTION_ISSUER_ENABLED === "true" &&
    config.environment === "production"
  ) {
    const { productionIssuerConfiguration } =
      await import("./production-issuer.js");
    const issuer = productionIssuerConfiguration(env);
    if (issuer?.submission_enabled) {
      const active = await db("saudi_production_control")
        .where({ installation_id: config.installation })
        .orderBy("sequence", "desc")
        .first("enabled");
      productionAvailable = active?.enabled === true;
    }
  }
  return {
    enabled: true,
    environment: config.environment,
    production_issuance_available: productionAvailable,
    documents: rows.map((r) => ({
      id: r.id,
      order_id: r.order_id,
      kind: r.kind,
      original_id: r.original_id,
      state: r.state,
      reason: r.reason,
      created_at: new Date(r.created_at).toISOString(),
      gross_minor: r.document?.gross_minor ?? null,
      net_minor: r.document?.net_minor ?? null,
      tax_minor: r.document?.tax_minor ?? null,
      currency: "sar",
    })),
  };
}
