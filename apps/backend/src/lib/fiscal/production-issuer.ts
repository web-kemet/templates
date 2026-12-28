import { createHash, randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { vaultConfiguration } from "../payment-connection/vault";
import { saudiOrderDocumentConfiguration } from "./native-order-documents";
import { saudiFiscalParty } from "./saudi-unsigned-document";
import { zatcaSimulationIdentity } from "./zatca-simulation-identity";
import {
  generateProductionIdentity,
  openProductionField,
  sealProductionField,
  productionPrivateKey,
  validateProductionCertificate,
  productionTrustAnchors,
} from "./production-identity";
import {
  productionDocument,
  signProductionDocument,
  INITIAL_SAUDI_PREVIOUS_HASH,
  validateClearedInvoice,
} from "./production-document";
import { productionSdkConfiguration } from "./production-sdk";
import { createZatcaProductionClient } from "./zatca-simulation-client";
function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonical((v as Record<string, unknown>)[k]),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(v);
}
const digest = (v: unknown) =>
  createHash("sha256").update(canonical(v)).digest("hex");
function dbFor(scope: MedusaContainer) {
  return scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
}
export function productionIssuerConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  for (const key of [
    "SAUDI_PRODUCTION_ISSUER_ENABLED",
    "SAUDI_PRODUCTION_SUBMISSION_ENABLED",
  ])
    if (env[key] !== undefined && !["true", "false"].includes(env[key]!))
      throw Error("Invalid production fiscal flag");
  if (env.SAUDI_PRODUCTION_ISSUER_ENABLED !== "true") return null;
  const sources = saudiOrderDocumentConfiguration(env);
  if (!sources || sources.environment !== "production")
    throw Error("Production accounting intake must be configured");
  productionSdkConfiguration(env);
  return {
    ...sources,
    roots: productionTrustAnchors(env),
    submission_enabled: env.SAUDI_PRODUCTION_SUBMISSION_ENABLED === "true",
  };
}
async function lock(trx: Knex.Transaction, installation: string) {
  await trx.raw(
    "set local lock_timeout='5s';set local statement_timeout='30s'",
  );
  await trx.raw("select pg_advisory_xact_lock(hashtextextended(?,718490125))", [
    "saudi-production:" + installation,
  ]);
}
async function control(db: Knex | Knex.Transaction, installation: string) {
  return db("saudi_production_control")
    .where({ installation_id: installation })
    .orderBy("sequence", "desc")
    .first();
}
async function revision(db: Knex | Knex.Transaction, installation: string) {
  const c = await control(db, installation);
  const ids = await db("saudi_production_identity")
    .where({ installation_id: installation })
    .select("version")
    .orderBy("version")
    .limit(21);
  return digest([c?.sequence ?? null, ids]);
}
function actor(id: string) {
  if (!/^user_[A-Za-z0-9]+$/.test(id)) throw Error("Merchant actor required");
}
export function productionIssuerCommand(raw: unknown) {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.getPrototypeOf(raw) !== Object.prototype
  )
    throw Error("Invalid production fiscal command");
  const b = raw as Record<string, any>;
  const fields: Record<string, string[]> = {
    prepare: ["key", "identity", "seller"],
    activate: ["version", "token", "secret", "chain"],
    pause: ["version"],
    resume: ["version"],
    issue: ["source_id", "invoice_type", "buyer"],
    submit: ["invoice_id"],
    reconcile: ["invoice_id"],
  };
  const keys = fields[b.operation];
  if (
    !keys ||
    Object.keys(b).sort().join() !==
      [...keys, "operation", "revision", "password", "mfa_code", "confirmation"]
        .sort()
        .join() ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code)) ||
    !/^[a-f0-9]{64}$/.test(b.revision) ||
    b.confirmation !== "production_" + b.operation
  )
    throw Error("Invalid production fiscal command");
  if (b.operation === "prepare") {
    if (!/^[a-f0-9]{32}$/.test(b.key)) throw Error("Invalid identity command");
    b.identity = zatcaSimulationIdentity(b.identity);
    b.seller = saudiFiscalParty(b.seller);
  }
  if (
    ["activate", "pause", "resume"].includes(b.operation) &&
    !/^zpc_[a-f0-9]{32}$/.test(b.version)
  )
    throw Error("Invalid production version");
  if (
    b.operation === "activate" &&
    (typeof b.token !== "string" ||
      b.token.length > 24000 ||
      typeof b.secret !== "string" ||
      !/^[A-Za-z0-9+/=_-]{8,512}$/.test(b.secret) ||
      b.secret === b.token ||
      !Array.isArray(b.chain) ||
      b.chain.length < 1 ||
      b.chain.length > 5 ||
      b.chain.some((c: unknown) => typeof c !== "string" || c.length > 16000))
  )
    throw Error("Invalid production credentials");
  if (b.operation === "issue") {
    if (
      !/^sod_[a-f0-9]{64}$/.test(b.source_id) ||
      !["standard", "simplified"].includes(b.invoice_type)
    )
      throw Error("Invalid production source");
    if (b.buyer !== null) b.buyer = saudiFiscalParty(b.buyer);
    if (b.invoice_type === "standard" && !b.buyer)
      throw Error("Standard invoice buyer required");
  }
  if (
    ["submit", "reconcile"].includes(b.operation) &&
    !/^spi_[a-f0-9]{64}$/.test(b.invoice_id)
  )
    throw Error("Invalid production invoice");
  return b;
}
export async function readProductionIssuer(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const cfg = productionIssuerConfiguration(env);
  if (!cfg)
    return {
      enabled: false,
      submission_enabled: false,
      identities: [],
      invoices: [],
    };
  const db = dbFor(scope),
    active = await control(db, cfg.installation);
  const identities = await db("saudi_production_identity as i")
    .leftJoin("saudi_production_credential as c", "c.version", "i.version")
    .where("i.installation_id", cfg.installation)
    .select("i.version", "i.identity", "i.seller", "i.csr", "c.fingerprint")
    .orderBy("i.created_at", "desc")
    .limit(20);
  const invoices = await db("saudi_production_invoice as i")
    .where("i.installation_id", cfg.installation)
    .select(
      "i.id",
      "i.source_id",
      "i.number",
      "i.document",
      "i.original_id",
      "i.created_at",
    )
    .orderBy("i.counter", "desc")
    .limit(100);
  const summaries: Record<string, unknown>[] = [];
  for (const i of invoices) {
    const a = await db("saudi_production_attempt as a")
      .leftJoin("saudi_production_receipt as r", "r.attempt_id", "a.id")
      .where("a.invoice_id", i.id)
      .orderBy("a.ordinal", "desc")
      .first("a.ordinal", "r.outcome", "r.warning_count", "r.error_count");
    summaries.push({
      id: i.id,
      source_id: i.source_id,
      number: i.number,
      kind: i.document.kind,
      invoice_type: i.document.invoice_type,
      original_id: i.original_id,
      created_at: new Date(i.created_at).toISOString(),
      state: a ? (a.outcome ?? "unconfirmed") : "signed",
      attempt_count: a?.ordinal ?? 0,
      warning_count: a?.warning_count ?? 0,
      error_count: a?.error_count ?? 0,
      customer_document_available:
        i.document.invoice_type === "simplified" || a?.outcome === "cleared",
    });
  }
  return {
    enabled: true,
    submission_enabled: cfg.submission_enabled,
    revision: await revision(db, cfg.installation),
    active_version: active?.version ?? null,
    paused: !active?.enabled,
    identities: identities.map((i) => ({
      ...i,
      active: active?.version === i.version && active?.enabled === true,
    })),
    invoices: summaries,
  };
}
export async function executeProductionIssuer(
  scope: MedusaContainer,
  actorId: string,
  command: ReturnType<typeof productionIssuerCommand>,
  env: NodeJS.ProcessEnv = process.env,
  transport: typeof fetch = fetch,
) {
  actor(actorId);
  const cfg = productionIssuerConfiguration(env);
  if (!cfg) throw Error("Production issuer disabled");
  const keyring = vaultConfiguration(env),
    db = dbFor(scope),
    installation = cfg.installation;
  if (["submit", "reconcile"].includes(command.operation)) {
    if ((await revision(db, installation)) !== command.revision)
      throw Error("Reload production setup");
    await submitProductionInvoice(
      scope,
      command.invoice_id,
      actorId,
      command.operation === "reconcile",
      env,
      transport,
    );
    return readProductionIssuer(scope, env);
  }
  await db.transaction(async (trx) => {
    await lock(trx, installation);
    // Source-id issuance is naturally idempotent even after response loss.
    if (command.operation === "issue") {
      const existing = await trx("saudi_production_invoice")
        .where({ source_id: command.source_id, installation_id: installation })
        .first();
      if (existing) {
        if (
          existing.document.invoice_type !== command.invoice_type ||
          digest(existing.document.buyer ?? null) !== digest(command.buyer)
        )
          throw Error("Existing invoice differs");
        return;
      }
    }
    if (command.operation === "prepare") {
      const existing = await trx("saudi_production_identity")
        .where({ version: "zpc_" + command.key, installation_id: installation })
        .first();
      if (existing) {
        if (
          digest(existing.identity) !== digest(command.identity) ||
          digest(existing.seller) !== digest(command.seller)
        )
          throw Error("Identity command differs");
        return;
      }
    }
    if ((await revision(trx, installation)) !== command.revision)
      throw Error("Reload production setup");
    if (command.operation === "prepare") {
      const count = await trx("saudi_production_identity")
        .where({ installation_id: installation })
        .count("* as n")
        .first();
      if (Number(count?.n) >= 20)
        throw Error("Identity history requires operator review");
      const generated = await generateProductionIdentity(
        command.identity,
        command.seller,
        installation,
        keyring,
        "zpc_" + command.key,
      );
      const prior = await trx("saudi_production_invoice as i")
        .join(
          "saudi_production_identity as d",
          "d.version",
          "i.credential_version",
        )
        .where("i.installation_id", installation)
        .first("d.identity");
      if (
        prior &&
        (prior.identity.vat_number !== generated.identity.vat_number ||
          prior.identity.serial_number !== generated.identity.serial_number)
      )
        throw Error("Preserve original merchant and EGS chain");
      await trx("saudi_production_identity").insert({
        ...generated,
        identity: JSON.stringify(generated.identity),
        seller: JSON.stringify(generated.seller),
        sealed_key: JSON.stringify(generated.sealed_key),
        actor_id: actorId,
      });
      return;
    }
    if (["activate", "pause", "resume"].includes(command.operation)) {
      const identity = await trx("saudi_production_identity")
        .where({ installation_id: installation, version: command.version })
        .first();
      if (!identity) throw Error("Production identity unavailable");
      if (command.operation === "activate") {
        if (
          await trx("saudi_production_credential")
            .where({ version: command.version })
            .first()
        )
          throw Error("Credentials already imported; use resume");
        const key = productionPrivateKey(
          identity.sealed_key,
          { installation, version: command.version },
          keyring,
        );
        const checked = await validateProductionCertificate(
          command.token,
          command.chain,
          key,
          identity.identity,
          cfg.roots,
        );
        const context = { installation, version: command.version };
        await trx("saudi_production_credential").insert({
          version: command.version,
          certificate_chain: JSON.stringify(command.chain),
          sealed_token: JSON.stringify(
            sealProductionField(
              command.token,
              { ...context, field: "token" },
              keyring,
            ),
          ),
          sealed_secret: JSON.stringify(
            sealProductionField(
              command.secret,
              { ...context, field: "secret" },
              keyring,
            ),
          ),
          fingerprint: checked.fingerprint,
          actor_id: actorId,
        });
      } else if (command.operation === "resume") {
        const c = await trx("saudi_production_credential")
          .where({ version: command.version })
          .first();
        if (!c) throw Error("Production credentials unavailable");
        await validateProductionCertificate(
          openProductionField(
            c.sealed_token,
            { installation, version: command.version, field: "token" },
            keyring,
          ),
          c.certificate_chain,
          productionPrivateKey(
            identity.sealed_key,
            { installation, version: command.version },
            keyring,
          ),
          identity.identity,
          cfg.roots,
        );
      } else {
        const current = await control(trx, installation);
        if (current?.version !== command.version)
          throw Error("Pause current identity only");
      }
      await trx("saudi_production_control").insert({
        installation_id: installation,
        version: command.version,
        enabled: command.operation !== "pause",
        actor_id: actorId,
      });
      return;
    }
    if (command.operation !== "issue") throw Error("Unknown production action");
    const active = await control(trx, installation);
    if (!active?.enabled) throw Error("Production issuance paused");
    const identity = await trx("saudi_production_identity")
        .where({ version: active.version, installation_id: installation })
        .first(),
      credential = await trx("saudi_production_credential")
        .where({ version: active.version })
        .first();
    if (!identity || !credential)
      throw Error("Production signing credentials unavailable");
    const context = { installation, version: identity.version },
      key = productionPrivateKey(identity.sealed_key, context, keyring),
      token = openProductionField(
        credential.sealed_token,
        { ...context, field: "token" },
        keyring,
      );
    await validateProductionCertificate(
      token,
      credential.certificate_chain,
      key,
      identity.identity,
      cfg.roots,
    );
    if (
      identity.identity.invoice_type[
        command.invoice_type === "standard" ? 0 : 1
      ] !== "1"
    )
      throw Error("Invoice type not enrolled for EGS");
    const source = await trx("saudi_order_document")
      .where({
        id: command.source_id,
        installation_id: installation,
        environment: "production",
        state: "awaiting_production_issuer",
      })
      .first();
    if (!source?.document)
      throw Error("Connected production accounting required");
    if (
      source.document.kind === "invoice" &&
      command.invoice_type === "simplified" &&
      (source.document.buyer_address?.company || command.buyer)
    )
      throw Error("Business buyer requires explicit standard invoice");
    const original = source.original_id
      ? await trx("saudi_production_invoice")
          .where({
            source_id: source.original_id,
            installation_id: installation,
          })
          .first()
      : null;
    if (
      original?.document.invoice_type === "standard" &&
      !(await trx("saudi_production_attempt as a")
        .join("saudi_production_receipt as r", "r.attempt_id", "a.id")
        .where({ "a.invoice_id": original.id, "r.outcome": "cleared" })
        .first())
    )
      throw Error(
        "Original standard invoice must clear before credit issuance",
      );
    const prior = await trx("saudi_production_invoice")
      .where({ installation_id: installation })
      .orderBy("counter", "desc")
      .first();
    const counter = (BigInt(prior?.counter ?? 0) + 1n).toString(),
      number = "SA-" + counter.padStart(10, "0"),
      uuid = randomUUID();
    const now = (await trx.raw("select clock_timestamp() as now")).rows[0]
        .now as Date,
      issued_at = new Date(now).toISOString().replace(/\.\d{3}Z$/, "Z");
    const document = productionDocument(source.document, {
      number,
      uuid,
      counter,
      previous_hash: prior?.invoice_hash ?? INITIAL_SAUDI_PREVIOUS_HASH,
      issued_at,
      seller: identity.seller,
      invoice_type: command.invoice_type,
      ...(command.buyer ? { buyer: command.buyer } : {}),
      ...(original ? { original } : {}),
    });
    const signed = await signProductionDocument(document, key, token, env);
    await trx("saudi_production_invoice").insert({
      id: "spi_" + digest(source.id),
      source_id: source.id,
      installation_id: installation,
      credential_version: identity.version,
      counter,
      number,
      uuid,
      previous_hash: document.previous_invoice_hash,
      invoice_hash: signed.invoice_hash,
      original_id: original?.id ?? null,
      document: JSON.stringify(document),
      xml: signed.xml,
      qr: signed.qr,
      actor_id: actorId,
    });
  });
  return readProductionIssuer(scope, env);
}
/** Commit an attempt BEFORE network I/O. A dead worker is held as unconfirmed, never auto-retried.
 * Manual reconciliation resubmits only the EXACT same signed XML/UUID/hash; it cannot reissue or renumber.
 */
export async function submitProductionInvoice(
  scope: MedusaContainer,
  invoiceId: string,
  actorId: string,
  reconcile = false,
  env: NodeJS.ProcessEnv = process.env,
  transport: typeof fetch = fetch,
) {
  const cfg = productionIssuerConfiguration(env);
  if (!cfg?.submission_enabled)
    throw Error("Production authority submission disabled");
  if (actorId !== "scheduled-worker") actor(actorId);
  if (reconcile && actorId === "scheduled-worker")
    throw Error("Manual reconciliation required");
  if (!/^spi_[a-f0-9]{64}$/.test(invoiceId))
    throw Error("Invalid production invoice");
  const db = dbFor(scope),
    keyring = vaultConfiguration(env),
    installation = cfg.installation;
  const reserved = await db.transaction(async (trx) => {
    await lock(trx, installation);
    const active = await control(trx, installation);
    if (!active?.enabled) throw Error("Production submission paused");
    const invoice = await trx("saudi_production_invoice")
      .where({ id: invoiceId, installation_id: installation })
      .first();
    if (!invoice) throw Error("Production invoice unavailable");
    const last = await trx("saudi_production_attempt as a")
      .leftJoin("saudi_production_receipt as r", "r.attempt_id", "a.id")
      .where("a.invoice_id", invoiceId)
      .orderBy("a.ordinal", "desc")
      .first("a.*", "r.outcome");
    if (last && !reconcile) return null;
    if (
      reconcile &&
      (!last ||
        !["unconfirmed", "authentication_failed"].includes(
          last.outcome ?? "unconfirmed",
        ) ||
        Date.now() - new Date(last.created_at).getTime() < 300000 ||
        last.ordinal >= 5)
    )
      throw Error("Reconciliation unavailable, cooling down or already final");
    if (
      invoice.original_id &&
      !(await trx("saudi_production_attempt as a")
        .join("saudi_production_receipt as r", "r.attempt_id", "a.id")
        .where("a.invoice_id", invoice.original_id)
        .whereIn("r.outcome", ["reported", "cleared"])
        .first())
    )
      throw Error("Report or clear original before credit submission");
    const credentials = await trx("saudi_production_credential as c")
      .join("saudi_production_identity as i", "i.version", "c.version")
      .where({ "c.version": active.version, "i.installation_id": installation })
      .select("c.*", "i.identity")
      .first();
    const signedIdentity = await trx("saudi_production_identity")
      .where({ version: invoice.credential_version })
      .first();
    if (
      !credentials ||
      credentials.identity.serial_number !==
        signedIdentity?.identity.serial_number ||
      credentials.identity.vat_number !== invoice.document.seller.vat_number
    )
      throw Error("Production authority account differs");
    const context = { installation, version: active.version };
    const token = openProductionField(
        credentials.sealed_token,
        { ...context, field: "token" },
        keyring,
      ),
      secret = openProductionField(
        credentials.sealed_secret,
        { ...context, field: "secret" },
        keyring,
      );
    // Request validation happens before reserving dispatch. Secrets never leave this function or enter audit rows.
    const client = createZatcaProductionClient(
      { binary_security_token: token, secret },
      transport,
    );
    const attempt = {
      id: randomUUID(),
      invoice_id: invoiceId,
      ordinal: Number(last?.ordinal ?? 0) + 1,
      actor_id: actorId,
      credential_version: active.version,
    };
    await trx("saudi_production_attempt").insert(attempt);
    return { invoice, attempt, client };
  });
  if (!reserved) return { state: "already_dispatched" };
  const { invoice, attempt, client } = reserved;
  const response = await client.submit({
    operation:
      invoice.document.invoice_type === "standard" ? "clearance" : "reporting",
    invoice: Buffer.from(invoice.xml).toString("base64"),
    invoice_hash: invoice.invoice_hash,
    uuid: invoice.uuid,
  });
  let outcome = response.outcome,
    cleared: string | null = null;
  if (outcome === "cleared") {
    try {
      cleared = await validateClearedInvoice(response.cleared_invoice, invoice);
    } catch {
      outcome = "unconfirmed";
    }
  }
  await db.transaction(async (trx) => {
    await lock(trx, installation);
    await trx("saudi_production_receipt").insert({
      attempt_id: attempt.id,
      outcome,
      http_status: response.http_status ?? null,
      warning_count: response.warning_count ?? 0,
      error_count: response.error_count ?? 0,
      cleared_xml: cleared,
    });
    if (outcome === "authentication_failed") {
      const current = await control(trx, installation);
      if (current?.enabled && current.version === attempt.credential_version)
        await trx("saudi_production_control").insert({
          installation_id: installation,
          version: current.version,
          enabled: false,
          actor_id: "scheduled-worker",
        });
    }
  });
  return { state: outcome };
}
export async function submitNextProductionInvoice(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const cfg = productionIssuerConfiguration(env);
  if (!cfg?.submission_enabled) return { state: "disabled" };
  const db = dbFor(scope),
    active = await control(db, cfg.installation);
  if (!active?.enabled) return { state: "paused" };
  const next = await db("saudi_production_invoice as i")
    .where("i.installation_id", cfg.installation)
    .whereNotExists(
      db("saudi_production_attempt as a")
        .select(db.raw("1"))
        .whereRaw("a.invoice_id=i.id"),
    )
    .where(function () {
      this.whereNull("i.original_id").orWhereExists(
        db("saudi_production_attempt as a")
          .join("saudi_production_receipt as r", "r.attempt_id", "a.id")
          .select(db.raw("1"))
          .whereRaw("a.invoice_id=i.original_id")
          .whereIn("r.outcome", ["reported", "cleared"]),
      );
    })
    .orderBy("i.counter")
    .first("i.id");
  if (!next) return { state: "idle" };
  return submitProductionInvoice(
    scope,
    next.id,
    "scheduled-worker",
    false,
    env,
  );
}
/** Issued artifacts remain readable when signing/submission is paused or disabled. */
export function productionArchiveInstallation(
  env: NodeJS.ProcessEnv = process.env,
) {
  const id = env.PAYMENT_INSTALLATION_ID ?? "";
  return /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : null;
}
export async function readProductionArchive(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const installation = productionArchiveInstallation(env);
  if (!installation) return { items: [] };
  const db = dbFor(scope);
  const items = await db("saudi_production_invoice as i")
    .where("i.installation_id", installation)
    .where(function () {
      this.whereRaw("i.document->>'invoice_type'='simplified'").orWhereExists(
        db("saudi_production_attempt as a")
          .join("saudi_production_receipt as r", "r.attempt_id", "a.id")
          .select(db.raw("1"))
          .whereRaw("a.invoice_id=i.id")
          .where("r.outcome", "cleared"),
      );
    })
    .select("i.id", "i.number", db.raw("i.document->>'kind' as kind"))
    .orderBy("i.counter", "desc")
    .limit(100);
  return { items };
}
export async function productionInvoiceDownload(
  scope: MedusaContainer,
  invoiceId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const installation = productionArchiveInstallation(env);
  if (!installation || !/^spi_[a-f0-9]{64}$/.test(invoiceId))
    throw Error("Invoice unavailable");
  const db = dbFor(scope),
    invoice = await db("saudi_production_invoice")
      .where({ id: invoiceId, installation_id: installation })
      .first();
  if (!invoice) throw Error("Invoice unavailable");
  if (invoice.document.invoice_type === "simplified")
    return {
      xml: invoice.xml,
      number: invoice.number,
      document: invoice.document,
    };
  const receipt = await db("saudi_production_receipt as r")
    .join("saudi_production_attempt as a", "a.id", "r.attempt_id")
    .where({ "a.invoice_id": invoiceId, "r.outcome": "cleared" })
    .first("r.cleared_xml");
  if (!receipt?.cleared_xml) throw Error("Standard invoice not cleared");
  return {
    xml: receipt.cleared_xml,
    number: invoice.number,
    document: invoice.document,
  };
}
