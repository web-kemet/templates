export const fiscalIdentityFields = [
  "common_name",
  "organization",
  "organizational_unit",
  "serial_number",
  "vat_number",
  "invoice_type",
  "registered_address",
  "business_category",
] as const;
export type FiscalIdentity = Record<
  (typeof fiscalIdentityFields)[number],
  string
>;
export type FiscalSetup = {
  environment: "simulation";
  production_ready: false;
  enrollment_enabled: boolean;
  identities: {
    version: string;
    identity: FiscalIdentity;
    retired: boolean;
    state:
      | "not_started"
      | "dispatching"
      | "unconfirmed"
      | "authentication_failed"
      | "rejected"
      | "issued_pending_validation";
    reconciliation_required: boolean;
  }[];
};
export type FiscalSetupState = {
  status: FiscalSetup;
  key: string;
  attempt: number;
  notice?: "saved" | "error";
  draft?: Partial<FiscalIdentity>;
};
export function parseFiscalSetup(raw: unknown): FiscalSetup {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid fiscal setup status");
  const r = raw as Record<string, unknown>;
  if (
    r.environment !== "simulation" ||
    r.production_ready !== false ||
    typeof r.enrollment_enabled !== "boolean" ||
    !Array.isArray(r.identities) ||
    r.identities.length > 100
  )
    throw Error("Invalid fiscal setup status");
  const seen = new Set<string>();
  const identities = r.identities.map((value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("Invalid fiscal identity");
    const i = value as Record<string, unknown>,
      d = i.identity as Record<string, unknown>;
    if (
      typeof i.version !== "string" ||
      !/^zic_[a-f0-9]{32}$/.test(i.version) ||
      seen.has(i.version) ||
      typeof i.retired !== "boolean" ||
      typeof i.state !== "string" ||
      ![
        "not_started",
        "dispatching",
        "unconfirmed",
        "authentication_failed",
        "rejected",
        "issued_pending_validation",
      ].includes(i.state) ||
      typeof i.reconciliation_required !== "boolean" ||
      i.reconciliation_required !==
        ["dispatching", "unconfirmed", "authentication_failed"].includes(
          i.state,
        ) ||
      !d ||
      typeof d !== "object" ||
      Array.isArray(d) ||
      Object.keys(d).sort().join() !== [...fiscalIdentityFields].sort().join()
    )
      throw Error("Invalid fiscal identity");
    for (const field of fiscalIdentityFields)
      if (
        typeof d[field] !== "string" ||
        !(d[field] as string).trim() ||
        (d[field] as string).length >
          (field === "registered_address" ? 500 : 200) ||
        /[\x00-\x1f\x7f]/.test(d[field] as string)
      )
        throw Error("Invalid fiscal identity");
    if (
      !/^3[0-9]{13}3$/.test(d.vat_number as string) ||
      !["1000", "0100", "1100"].includes(d.invoice_type as string)
    )
      throw Error("Invalid fiscal identity");
    seen.add(i.version);
    return {
      version: i.version,
      identity: Object.fromEntries(
        fiscalIdentityFields.map((f) => [f, d[f]]),
      ) as FiscalIdentity,
      retired: i.retired,
      state: i.state as FiscalSetup["identities"][number]["state"],
      reconciliation_required: i.reconciliation_required,
    };
  });
  return {
    environment: "simulation",
    production_ready: false,
    enrollment_enabled: r.enrollment_enabled,
    identities,
  };
}
