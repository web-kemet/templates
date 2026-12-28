export type ProductionIssuerState = {
  enabled: boolean;
  submission_enabled: boolean;
  revision?: string;
  active_version?: string | null;
  paused?: boolean;
  identities: {
    version: string;
    identity: Record<string, string>;
    csr: string;
    fingerprint: string | null;
    active: boolean;
  }[];
  invoices: {
    id: string;
    source_id: string;
    number: string;
    kind: "invoice" | "credit_note";
    invoice_type: "standard" | "simplified";
    original_id: string | null;
    state: string;
    attempt_count: number;
    customer_document_available: boolean;
  }[];
};
const object = (v: unknown): Record<string, any> => {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw Error("Invalid fiscal status");
  return v;
};
const text = (v: unknown, max: number) => {
  if (
    typeof v !== "string" ||
    !v ||
    v.length > max ||
    /[\x00-\x1f\x7f]/.test(v)
  )
    throw Error("Invalid fiscal status");
  return v;
};
const reference = (v: unknown, prefix: string) => {
  if (
    typeof v !== "string" ||
    !new RegExp(
      "^" + prefix + "_[a-f0-9]{" + (prefix === "zpc" ? 32 : 64) + "}$",
    ).test(v)
  )
    throw Error("Invalid fiscal reference");
  return v;
};
export function parseProductionIssuer(raw: unknown): ProductionIssuerState {
  const r = object(raw);
  if (
    typeof r.enabled !== "boolean" ||
    typeof r.submission_enabled !== "boolean" ||
    !Array.isArray(r.identities) ||
    r.identities.length > 20 ||
    !Array.isArray(r.invoices) ||
    r.invoices.length > 100
  )
    throw Error("Invalid fiscal status");
  if (!r.enabled) {
    if (r.submission_enabled || r.identities.length || r.invoices.length)
      throw Error("Invalid disabled fiscal status");
    return {
      enabled: false,
      submission_enabled: false,
      identities: [],
      invoices: [],
    };
  }
  if (
    typeof r.paused !== "boolean" ||
    !r.revision ||
    !/^[a-f0-9]{64}$/.test(r.revision) ||
    (r.active_version !== null && !/^zpc_[a-f0-9]{32}$/.test(r.active_version))
  )
    throw Error("Invalid fiscal setup");
  const identities = r.identities.map((v) => {
    const i = object(v),
      identity = object(i.identity);
    if (
      typeof i.active !== "boolean" ||
      typeof i.csr !== "string" ||
      i.csr.length > 16000 ||
      !/^-----BEGIN CERTIFICATE REQUEST-----\n[\s\S]+\n-----END CERTIFICATE REQUEST-----\n?$/.test(
        i.csr,
      ) ||
      (i.fingerprint !== null &&
        (typeof i.fingerprint !== "string" ||
          !/^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/.test(i.fingerprint))) ||
      !/^3[0-9]{13}3$/.test(identity.vat_number)
    )
      throw Error("Invalid fiscal identity");
    return {
      version: reference(i.version, "zpc"),
      identity: {
        organization: text(identity.organization, 200),
        common_name: text(identity.common_name, 200),
        vat_number: identity.vat_number,
      },
      csr: i.csr,
      fingerprint: i.fingerprint,
      active: i.active,
    };
  });
  const invoices = r.invoices.map((v) => {
    const i = object(v);
    if (
      !["invoice", "credit_note"].includes(i.kind) ||
      !["standard", "simplified"].includes(i.invoice_type) ||
      ![
        "signed",
        "reported",
        "cleared",
        "rejected",
        "authentication_failed",
        "unconfirmed",
      ].includes(i.state) ||
      !/^SA-[0-9]{10,15}$/.test(i.number) ||
      !Number.isInteger(i.attempt_count) ||
      i.attempt_count < 0 ||
      i.attempt_count > 5 ||
      typeof i.customer_document_available !== "boolean" ||
      i.customer_document_available !==
        (i.invoice_type === "simplified" || i.state === "cleared") ||
      (i.kind === "invoice"
        ? i.original_id !== null
        : typeof i.original_id !== "string")
    )
      throw Error("Invalid fiscal invoice status");
    return {
      id: reference(i.id, "spi"),
      source_id: reference(i.source_id, "sod"),
      number: i.number,
      kind: i.kind,
      invoice_type: i.invoice_type,
      original_id:
        i.original_id === null ? null : reference(i.original_id, "spi"),
      state: i.state,
      attempt_count: i.attempt_count,
      customer_document_available: i.customer_document_available,
    } as ProductionIssuerState["invoices"][number];
  });
  if (
    new Set(identities.map((i) => i.version)).size !== identities.length ||
    new Set(invoices.map((i) => i.id)).size !== invoices.length ||
    identities.some(
      (i) => i.active && (i.version !== r.active_version || r.paused),
    )
  )
    throw Error("Inconsistent fiscal status");
  return {
    enabled: true,
    submission_enabled: r.submission_enabled,
    revision: r.revision,
    active_version: r.active_version,
    paused: r.paused,
    identities,
    invoices,
  };
}
