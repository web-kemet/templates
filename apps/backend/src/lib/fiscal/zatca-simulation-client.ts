/** Fixed-origin simulation transport only. Does not generate/validate/sign legal XML. */
const origin = "https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation";
const paths = {
  reporting: "/invoices/reporting/single",
  clearance: "/invoices/clearance/single",
  compliance: "/compliance/invoices",
} as const;
export type ZatcaSimulationOperation = keyof typeof paths;
export type ZatcaSimulationResult = {
  environment: "simulation";
  outcome:
    | "reported"
    | "cleared"
    | "validation_passed"
    | "rejected"
    | "authentication_failed"
    | "unconfirmed";
  http_status?: number;
  warning_count?: number;
  error_count?: number;
  cleared_invoice?: string;
  automatic_retry_allowed: false;
};
function plain(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}
function base64(value: unknown, min: number, max: number): value is string {
  if (
    typeof value !== "string" ||
    value.length > Math.ceil(max / 3) * 4 ||
    value.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
  )
    return false;
  const bytes = Buffer.from(value, "base64");
  return (
    bytes.length >= min &&
    bytes.length <= max &&
    bytes.toString("base64") === value
  );
}
function credentials(raw: unknown) {
  if (
    !plain(raw) ||
    Object.keys(raw).sort().join() !== "binary_security_token,secret"
  )
    throw Error("Invalid ZATCA simulation credentials");
  const { binary_security_token: token, secret } = raw;
  if (
    typeof token !== "string" ||
    !/^[A-Za-z0-9+/=]{16,16384}$/.test(token) ||
    typeof secret !== "string" ||
    !/^[A-Za-z0-9+/=_-]{8,512}$/.test(secret) ||
    token === secret
  )
    throw Error("Invalid ZATCA simulation credentials");
  return Buffer.from(token + ":" + secret).toString("base64");
}
export function zatcaSimulationRequest(raw: unknown) {
  if (
    !plain(raw) ||
    Object.keys(raw).sort().join() !== "invoice,invoice_hash,operation,uuid" ||
    typeof raw.operation !== "string" ||
    !Object.prototype.hasOwnProperty.call(paths, raw.operation) ||
    typeof raw.uuid !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
      raw.uuid,
    ) ||
    !base64(raw.invoice_hash, 32, 32) ||
    !base64(raw.invoice, 1, 1024 * 1024)
  )
    throw Error("Invalid ZATCA simulation submission");
  return {
    operation: raw.operation as ZatcaSimulationOperation,
    body: JSON.stringify({
      invoiceHash: raw.invoice_hash,
      uuid: raw.uuid,
      invoice: raw.invoice,
    }),
  };
}
async function json(response: Response): Promise<unknown> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      response.headers.get("content-type") || "",
    ) ||
    !response.body
  ) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader(),
    parts: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 2 * 1024 * 1024) {
        await reader.cancel();
        return null;
      }
      parts.push(part.value);
    }
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } finally {
    reader.releaseLock();
  }
}
function projection(value: unknown) {
  if (!plain(value) || !plain(value.validationResults)) return null;
  const result = value.validationResults;
  if (
    !["PASS", "WARNING", "ERROR"].includes(String(result.status)) ||
    !Array.isArray(result.warningMessages) ||
    !Array.isArray(result.errorMessages) ||
    result.warningMessages.length > 1000 ||
    result.errorMessages.length > 1000
  )
    return null;
  const messages = [...result.warningMessages, ...result.errorMessages];
  if (
    messages.some(
      (message) =>
        !plain(message) ||
        typeof message.code !== "string" ||
        message.code.length > 1000,
    )
  )
    return null;
  if (
    (result.status === "ERROR") !== result.errorMessages.length > 0 ||
    (result.status === "PASS" && result.warningMessages.length > 0) ||
    (result.status === "WARNING" && result.warningMessages.length === 0)
  )
    return null;
  return {
    status: result.status,
    warning_count: result.warningMessages.length,
    error_count: result.errorMessages.length,
  };
}
/** Credentials belong to the merchant's simulation CSID. Caller must verify payload/signature/account binding before calling. */
export function createZatcaSimulationClient(
  rawCredentials: unknown,
  transport: typeof fetch = fetch,
) {
  return createZatcaTransport(rawCredentials, origin, "simulation", transport);
}
/** Fixed production endpoints, with no configurable URL or simulation credential promotion. */
export function createZatcaProductionClient(
  rawCredentials: unknown,
  transport: typeof fetch = fetch,
) {
  const client = createZatcaTransport(
    rawCredentials,
    "https://gw-fatoora.zatca.gov.sa/e-invoicing/core",
    "production",
    transport,
  );
  return {
    async submit(raw: unknown) {
      if (zatcaSimulationRequest(raw).operation === "compliance")
        throw Error("Use production reporting or clearance only");
      return client.submit(raw);
    },
  };
}
function createZatcaTransport<E extends "simulation" | "production">(
  rawCredentials: unknown,
  endpoint: string,
  environment: E,
  transport: typeof fetch,
) {
  const authorization = "Basic " + credentials(rawCredentials);
  return {
    async submit(
      raw: unknown,
    ): Promise<
      Omit<ZatcaSimulationResult, "environment"> & { environment: E }
    > {
      // Validate before any network I/O. No configurable URL/environment/header escape hatch.
      const input = zatcaSimulationRequest(raw);
      const base = {
        environment,
        automatic_retry_allowed: false as const,
      };
      let http_status: number | undefined;
      try {
        const response = await transport(endpoint + paths[input.operation], {
          method: "POST",
          redirect: "error",
          cache: "no-store",
          credentials: "omit",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "Accept-Version": "V2",
            "Accept-Language": "en",
            Authorization: authorization,
            ...(input.operation === "clearance"
              ? { "Clearance-Status": "1" }
              : {}),
          },
          body: input.body,
          signal: AbortSignal.timeout(10000),
        });
        http_status = response.status;
        if ([401, 403].includes(http_status)) {
          await response.body?.cancel();
          return { ...base, http_status, outcome: "authentication_failed" };
        }
        if (![200, 202, 400, 409, 422].includes(http_status)) {
          await response.body?.cancel();
          return { ...base, http_status, outcome: "unconfirmed" };
        }
        const body = await json(response),
          validation = projection(body);
        if (!plain(body) || !validation)
          return { ...base, http_status, outcome: "unconfirmed" };
        const { status, ...issues } = validation;
        const reported = body.reportingStatus === "REPORTED",
          cleared = body.clearanceStatus === "CLEARED";
        if (validation.error_count > 0)
          return {
            ...base,
            http_status,
            ...issues,
            outcome: reported || cleared ? "unconfirmed" : "rejected",
          };
        if (![200, 202].includes(http_status))
          return { ...base, http_status, ...issues, outcome: "unconfirmed" };
        if (input.operation === "reporting" && reported && !cleared)
          return { ...base, http_status, ...issues, outcome: "reported" };
        if (
          input.operation === "clearance" &&
          http_status === 200 &&
          cleared &&
          !reported &&
          base64(body.clearedInvoice, 1, 1024 * 1024)
        )
          return {
            ...base,
            http_status,
            ...issues,
            outcome: "cleared",
            cleared_invoice: body.clearedInvoice,
          };
        if (
          input.operation === "compliance" &&
          http_status === 200 &&
          !reported &&
          !cleared
        )
          return {
            ...base,
            http_status,
            ...issues,
            outcome: "validation_passed",
          };
        return { ...base, http_status, ...issues, outcome: "unconfirmed" };
      } catch {
        // A timeout, malformed response or transport error can follow authority receipt.
        // Never disclose raw errors, credentials, XML or authority message text.
        return {
          ...base,
          ...(http_status !== undefined ? { http_status } : {}),
          outcome: "unconfirmed",
        };
      }
    },
  };
}
