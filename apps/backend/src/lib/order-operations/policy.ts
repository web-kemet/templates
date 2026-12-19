export const orderOperationKinds = ["fulfill", "cancel", "refund"] as const;
export type OrderOperationKind = (typeof orderOperationKinds)[number];
export function orderOperationsInstalled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.MERCHANT_ORDER_OPERATIONS_ENABLED === "true" &&
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true" &&
    env.PAYMENT_CHECKOUT_STAGE === "isolated-staging"
  );
}
/** No client-supplied amount, account, provider or inventory allocation. */
export function orderOperationCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid operation");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,kind,mfa_code,password,revision" ||
    typeof b.kind !== "string" ||
    !orderOperationKinds.includes(b.kind as OrderOperationKind) ||
    b.confirmation !== "request_review_only_no_execution" ||
    typeof b.command_id !== "string" ||
    !/^[a-f0-9]{32}$/.test(b.command_id) ||
    typeof b.revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(b.revision) ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^[0-9]{6,8}$/.test(b.mfa_code))
  ) {
    throw Error("Explicit revisioned owner confirmation required");
  }
  return {
    kind: b.kind as OrderOperationKind,
    revision: b.revision,
    command_id: b.command_id,
    password: b.password,
    mfa_code: b.mfa_code,
  };
}

export function manualDispatchCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid dispatch");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,mfa_code,password,revision" ||
    b.confirmation !== "confirm_full_order_manually_shipped"
  )
    throw Error("Explicit manual shipping confirmation required");
  const parsed = orderOperationCommand({
    ...b,
    kind: "fulfill",
    confirmation: "request_review_only_no_execution",
  });
  return parsed;
}
export function refundExecutionCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid refund");
  const b = raw as Record<string, unknown>;
  if (
    !["refund", "cancel"].includes(String(b.kind)) ||
    b.confirmation !== "confirm_full_refund_original_account"
  )
    throw Error("Explicit full refund confirmation required");
  return orderOperationCommand({
    ...b,
    confirmation: "request_review_only_no_execution",
  });
}
export function refundReconciliationCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid reconciliation");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !== "confirmation,mfa_code,password" ||
    b.confirmation !== "read_original_provider_only"
  )
    throw Error("Read-only reconciliation confirmation required");
  const parsed = orderOperationCommand({
    ...b,
    confirmation: "request_review_only_no_execution",
    kind: "refund",
    command_id: "0".repeat(32),
    revision: "0".repeat(64),
  });
  return { password: parsed.password, mfa_code: parsed.mfa_code };
}

export function deliveryCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid delivery");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,mfa_code,password,revision" ||
    b.confirmation !== "confirm_full_order_received_by_customer"
  )
    throw Error("Explicit delivery confirmation required");
  return orderOperationCommand({
    ...b,
    kind: "fulfill",
    confirmation: "request_review_only_no_execution",
  });
}

export function partialDispatchCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid partial dispatch");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,items,mfa_code,password,revision" ||
    b.confirmation !== "confirm_selected_items_manually_shipped" ||
    !Array.isArray(b.items) ||
    b.items.length < 1 ||
    b.items.length > 100
  )
    throw Error("Explicit selected shipment confirmation required");
  const items = b.items
    .map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item))
        throw Error("Invalid selected line");
      const row = item as Record<string, unknown>;
      if (
        Object.keys(row).sort().join() !== "line_item_id,quantity" ||
        typeof row.line_item_id !== "string" ||
        !/^ordli_[A-Za-z0-9]{1,100}$/.test(row.line_item_id) ||
        !Number.isSafeInteger(row.quantity) ||
        Number(row.quantity) < 1 ||
        Number(row.quantity) > 1000000
      )
        throw Error("Invalid selected quantity");
      return { line_item_id: row.line_item_id, quantity: Number(row.quantity) };
    })
    .sort((a, b) => a.line_item_id.localeCompare(b.line_item_id));
  if (new Set(items.map((i) => i.line_item_id)).size !== items.length)
    throw Error("Duplicate selected line");
  const { items: _, ...identity } = b;
  return {
    ...orderOperationCommand({
      ...identity,
      kind: "fulfill",
      confirmation: "request_review_only_no_execution",
    }),
    items,
  };
}

export function reviewDecisionCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid review decision");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,decision,mfa_code,password,reason,revision" ||
    b.confirmation !== "record_review_decision_no_execution" ||
    !["withdraw", "escalate"].includes(String(b.decision)) ||
    !(
      b.decision === "withdraw"
        ? ["request_withdrawn", "duplicate_request"]
        : ["provider_followup", "logistics_followup"]
    ).includes(String(b.reason))
  )
    throw Error("Explicit non-executing decision required");
  const { decision, reason, ...identity } = b;
  return {
    ...orderOperationCommand({
      ...identity,
      kind: "fulfill",
      confirmation: "request_review_only_no_execution",
    }),
    decision: String(decision),
    reason: String(reason),
  };
}

export function returnCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid return");
  const b = raw as Record<string, any>;
  if (
    Object.keys(b).sort().join() !==
      "action,command_id,confirmation,items,mfa_code,password,request_id,revision" ||
    b.confirmation !== "record_physical_return_no_money_or_stock" ||
    !["request", "approve", "reject", "inspect"].includes(b.action) ||
    typeof b.request_id !== "string" ||
    !/^[a-f0-9]{32}$/.test(b.request_id)
  )
    throw Error("Invalid return command");
  const items = b.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 100)
    throw Error("Invalid return lines");
  for (const i of items) {
    if (
      !i ||
      typeof i !== "object" ||
      Array.isArray(i) ||
      Object.keys(i).sort().join() !==
        (b.action === "inspect"
          ? "damaged,line_item_id,quantity,restockable"
          : "line_item_id,quantity") ||
      typeof i.line_item_id !== "string" ||
      !/^ordli_[A-Za-z0-9]{1,100}$/.test(i.line_item_id) ||
      !Number.isSafeInteger(i.quantity) ||
      i.quantity < 1 ||
      i.quantity > 1000000 ||
      (b.action === "inspect" &&
        (!Number.isSafeInteger(i.restockable) ||
          !Number.isSafeInteger(i.damaged) ||
          i.restockable < 0 ||
          i.damaged < 0 ||
          i.restockable + i.damaged !== i.quantity))
    )
      throw Error("Invalid return line");
  }
  if (new Set(items.map((i) => i.line_item_id)).size !== items.length)
    throw Error("Duplicate return line");
  const identity = orderOperationCommand({
    password: b.password,
    mfa_code: b.mfa_code,
    command_id: b.command_id,
    revision: b.revision,
    kind: "fulfill",
    confirmation: "request_review_only_no_execution",
  });
  return {
    ...identity,
    action: String(b.action),
    request_id: b.request_id,
    items: items
      .map((i) => ({ ...i }))
      .sort((a, b) => a.line_item_id.localeCompare(b.line_item_id)),
  };
}

export function returnRestockCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid restock");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,inspection_id,mfa_code,password,revision" ||
    b.confirmation !== "restock_inspected_restorable_units_original_point" ||
    typeof b.inspection_id !== "string" ||
    !/^mret_[a-f0-9]{64}$/.test(b.inspection_id)
  )
    throw Error("Explicit original-point restock confirmation required");
  return {
    ...orderOperationCommand({
      password: b.password,
      mfa_code: b.mfa_code,
      revision: b.revision,
      command_id: b.command_id,
      kind: "fulfill",
      confirmation: "request_review_only_no_execution",
    }),
    inspection_id: b.inspection_id,
  };
}

export function partialRefundCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid partial refund");
  const input = raw as Record<string, unknown>;
  const { refund_shipping = false, ...b } = input;
  if (typeof refund_shipping !== "boolean")
    throw Error("Explicit shipping choice required");
  if (
    Object.keys(b).sort().join() !==
      "command_id,confirmation,inspection_id,mfa_code,password,revision" ||
    b.confirmation !== "refund_inspected_units_original_account" ||
    typeof b.inspection_id !== "string" ||
    !/^mret_[a-f0-9]{64}$/.test(b.inspection_id)
  )
    throw Error("Explicit original-account refund required");
  return {
    refund_shipping,
    ...orderOperationCommand({
      password: b.password,
      mfa_code: b.mfa_code,
      command_id: b.command_id,
      revision: b.revision,
      kind: "refund",
      confirmation: "request_review_only_no_execution",
    }),
    inspection_id: b.inspection_id,
  };
}
