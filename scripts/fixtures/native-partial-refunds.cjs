const assert = require("node:assert/strict");
module.exports = async function ({
  container,
  orderId,
  allocated = false,
  rounded = false,
}) {
  const {
    ContainerRegistrationKeys,
    Modules,
  } = require("@medusajs/framework/utils");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  if (!(await db("merchant_partial_refund_install").first()))
    await db.transaction((trx) =>
      lib("partial-refund-install").installPartialRefundGuards(trx),
    );
  if (rounded) {
    const apportion = async (components, captured) =>
      (
        await db.raw(
          "select merchant_refund_apportion(?::jsonb,?::numeric) allocation",
          [JSON.stringify(components), captured],
        )
      ).rows[0].allocation;
    for (let a = 0; a <= 12; a += 3)
      for (let b = 0; b <= 12; b += 3) {
        const c = (10 - ((a + b) % 10)) % 10,
          captured = (a + b + c) / 10;
        if (!captured) continue;
        const components = [
          { key: "item:a", raw_minor: (a / 10).toFixed(1) },
          { key: "item:b", raw_minor: (b / 10).toFixed(1) },
          { key: "shipping", raw_minor: (c / 10).toFixed(1) },
        ];
        const result = await apportion(components, captured);
        assert.deepEqual(
          result,
          await apportion([...components].reverse(), captured),
        );
        assert.equal(
          result.reduce((n, l) => n + BigInt(l.net_minor), 0n),
          BigInt(captured),
        );
        for (const l of result) {
          const raw = Number(components.find((c) => c.key === l.key).raw_minor);
          assert.ok(
            Number(l.net_minor) >= Math.floor(raw) &&
              Number(l.net_minor) <= Math.ceil(raw),
          );
        }
      }
    assert.deepEqual(
      (
        await apportion(
          [
            { key: "shipping", raw_minor: "0.5" },
            { key: "item:a", raw_minor: "0.5" },
          ],
          1,
        )
      ).map((l) => [l.key, l.net_minor]),
      [
        ["item:a", "1"],
        ["shipping", "0"],
      ],
    );
    for (const [components, captured] of [
      [[{ key: "a", raw_minor: "0.5" }], 1],
      [
        [
          { key: "a", raw_minor: "0.5" },
          { key: "a", raw_minor: "0.5" },
        ],
        1,
      ],
      [
        [
          { key: "a", raw_minor: "-1" },
          { key: "b", raw_minor: "2" },
        ],
        1,
      ],
      [[{ key: "a", raw_minor: "1.5" }], 1.5],
      [[{ key: "a", raw_minor: "9007199254740992" }], "9007199254740992"],
    ])
      await assert.rejects(apportion(components, captured));
  }
  if (allocated) {
    const { getLineItemTotals } = require("@medusajs/framework/utils");
    for (const inclusive of [false, true])
      for (const inclusiveDiscount of [false, true]) {
        const input = {
          unit_price: inclusive ? 12 : 10,
          quantity: 2,
          is_tax_inclusive: inclusive,
          tax_lines: [{ rate: 20 }],
          adjustments: [
            {
              amount: inclusiveDiscount ? 2.4 : 2,
              is_tax_inclusive: inclusiveDiscount,
            },
          ],
        };
        const native = getLineItemTotals(structuredClone(input), {
          includeTax: false,
        });
        const sql = (
          await db.raw(
            "select merchant_refund_component_minor(?::jsonb)::text amount",
            [JSON.stringify(input)],
          )
        ).rows[0].amount;
        assert.equal(Number(sql), 2160);
        assert.equal(Number(native.total), 21.6);
      }
    for (const input of [
      {
        unit_price: 0.01,
        quantity: 1,
        is_tax_inclusive: false,
        tax_lines: [{ rate: 20 }],
        adjustments: [],
      },
      {
        unit_price: 10,
        quantity: 1,
        is_tax_inclusive: false,
        tax_lines: [],
        adjustments: [{ amount: 11 }],
      },
      {
        unit_price: 10,
        quantity: 1,
        is_tax_inclusive: false,
        tax_lines: [{ rate: -1 }],
        adjustments: [],
      },
    ])
      await assert.rejects(
        db.raw("select merchant_refund_component_minor(?::jsonb)", [
          JSON.stringify(input),
        ]),
      );
  }
  process.env.MERCHANT_RETURNS_ENABLED = "true";
  process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "true";
  const { recordReturn } = lib("returns"),
    { admitPartialRefund, executePartialRefund, reconcilePartialRefund } =
      lib("partial-refund");
  const line = await db("order_item").where({ order_id: orderId }).first();
  let serial = 500;
  async function event(action, request, extra = {}) {
    return recordReturn(container, "user_synthetic", orderId, {
      action,
      request_id: request,
      command_id: (serial++).toString(16).padStart(32, "0"),
      revision: (
        await db.raw("select merchant_return_revision(?) revision", [orderId])
      ).rows[0].revision,
      password: "synthetic",
      mfa_code: "",
      confirmation: "record_physical_return_no_money_or_stock",
      items: [{ line_item_id: line.item_id, quantity: 1, ...extra }],
    });
  }
  // Return records remain independent of financial reservations.
  const a = "a".repeat(32),
    b = "b".repeat(32);
  for (const request of [a]) {
    await event("request", request);
    await event("approve", request);
    await event("inspect", request, { restockable: 0, damaged: 1 });
  }
  const inspections = await db("merchant_return_event")
    .where({ order_id: orderId, action: "inspect" })
    .orderBy("sequence");
  const payment = await db("payment as p")
    .join(
      "order_payment_collection as l",
      "l.payment_collection_id",
      "p.payment_collection_id",
    )
    .where({ "l.order_id": orderId })
    .select("p.*")
    .first();
  const stock = await db("inventory_level").select("*").orderBy("id"),
    captures = await db("capture")
      .where({ payment_id: payment.id })
      .orderBy("id");
  const command = async (inspection) => ({
    inspection_id: inspection.id,
    command_id: (serial++).toString(16).padStart(32, "0"),
    revision: (
      await db.raw("select merchant_partial_refund_revision(?) revision", [
        orderId,
      ])
    ).rows[0].revision,
    password: "synthetic",
    mfa_code: "",
    confirmation: "refund_inspected_units_original_account",
  });
  const firstCommand = {
    ...(await command(inspections[0])),
    ...(allocated ? { refund_shipping: true } : {}),
  };
  if (allocated) {
    const { previewPartialRefund } = lib("partial-refund-preview");
    process.env.MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED = "true";
    const without = await previewPartialRefund(
      container,
      orderId,
      inspections[0].id,
    );
    const withShipping = await previewPartialRefund(
      container,
      orderId,
      inspections[0].id,
      true,
    );
    assert.equal(without.amount_minor, rounded ? "1089" : "1080");
    assert.equal(withShipping.amount_minor, rounded ? "1111" : "1120");
    assert.equal(withShipping.shipping_refund_minor, rounded ? "22" : "40");
    assert.equal(withShipping.rounding_adjusted, rounded);
    assert.equal(
      withShipping.rounding_policy,
      "largest_remainder_original_capture_v1",
    );
    if (rounded) {
      const item = withShipping.rounding_components.find(
        (b) => b.component_key === "item:" + line.item_id,
      );
      const shipping = withShipping.rounding_components.find(
        (b) => b.component_key === "shipping",
      );
      assert.equal(Number(item.raw_minor), 2177.5);
      assert.equal(Number(item.net_minor), 2178);
      assert.equal(Number(shipping.raw_minor), 22.5);
      assert.equal(Number(shipping.net_minor), 22);
    }
    const tax = await db("order_line_item_tax_line")
      .where({ item_id: line.item_id })
      .first();
    const discount = await db("order_line_item_adjustment")
      .where({ item_id: line.item_id })
      .first();
    const shipping = await db("order_shipping")
      .where({ order_id: orderId })
      .first();
    await assert.rejects(
      db("order_line_item_tax_line").where({ id: tax.id }).update({ rate: 21 }),
    );
    if (discount)
      await assert.rejects(
        db("order_line_item_adjustment")
          .where({ id: discount.id })
          .update({ amount: 3 }),
      );
    await assert.rejects(
      db("order_shipping_method")
        .where({ id: shipping.shipping_method_id })
        .update({ amount: 0.5 }),
    );
    await assert.rejects(
      db("order_shipping").where({ order_id: orderId }).del(),
    );
  }
  const cartLink = await db("order_cart").where({ order_id: orderId }).first();
  await require(
    base + "/lib/checkout-write-barrier.js",
  ).withCheckoutWriteBarrier(
    container,
    cartLink.cart_id,
    undefined,
    async () => {
      await assert.rejects(
        admitPartialRefund(container, "user_synthetic", orderId, firstCommand),
      );
    },
  );
  const concurrent = await Promise.allSettled(
    [1, 2, 3].map(() =>
      admitPartialRefund(container, "user_synthetic", orderId, firstCommand),
    ),
  );
  const admitted = concurrent
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value);
  assert.equal(admitted.filter((r) => !r.replay).length, 1);
  const id = admitted[0].id;
  const ledger = await db("merchant_partial_refund").where({ id }).first();
  assert.equal(
    ledger.baseline.allocation_policy,
    "largest_remainder_original_capture_v1",
  );
  assert.equal(
    ledger.baseline.paid_buckets.reduce((n, b) => n + Number(b.net_minor), 0),
    2200,
  );
  if (rounded) {
    assert.equal(
      Number(
        ledger.baseline.paid_buckets.find((b) => b.component_key === "shipping")
          .net_minor,
      ),
      22,
    );
    await assert.rejects(
      db("merchant_partial_refund")
        .where({ id })
        .update({
          baseline: { ...ledger.baseline, allocation_policy: "other" },
        }),
    );
  }

  assert.equal(
    (
      await admitPartialRefund(
        container,
        "user_synthetic",
        orderId,
        firstCommand,
      )
    ).replay,
    true,
  );
  await event("request", b);
  await event("approve", b);
  const nextInspection = await event("inspect", b, {
    restockable: 0,
    damaged: 1,
  });
  inspections.push(
    await db("merchant_return_event").where({ id: nextInspection.id }).first(),
  );
  if (rounded) {
    const preview = await lib("partial-refund-preview").previewPartialRefund(
      container,
      orderId,
      inspections[1].id,
    );
    assert.equal(preview.amount_minor, "1089");
    assert.equal(preview.remaining_minor, "0");
    assert.equal(preview.rounding_adjusted, true);
    const buckets = preview.rounding_components;
    assert.equal(
      Number(
        buckets.find((b) => b.component_key === "item:" + line.item_id)
          .net_minor,
      ),
      2178,
    );
    await assert.rejects(
      lib("partial-refund-preview").previewPartialRefund(
        container,
        orderId,
        inspections[1].id,
        true,
      ),
      /Shipping absent or already reserved/,
    );
  }
  await assert.rejects(
    admitPartialRefund(
      container,
      "user_synthetic",
      orderId,
      await command(inspections[1]),
    ),
    /Unresolved/,
  );
  const nativeFence = require(
    base + "/lib/checkout-admin-write.js",
  ).checkoutAdminWriteMiddleware;
  for (const disabled of [false, true]) {
    const before = process.env.MERCHANT_TEST_CHECKOUT_ENABLED;
    if (disabled) process.env.MERCHANT_TEST_CHECKOUT_ENABLED = "false";
    let error;
    await nativeFence(
      {
        scope: container,
        originalUrl: "/admin/payments/" + payment.id + "/refund",
        body: { amount: 11 },
      },
      { headersSent: false, destroyed: false },
      (e) => {
        error = e;
      },
    );
    assert.ok(error, "native refund bypass must stop before provider I/O");
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED = before;
  }
  const adapter = container
    .resolve(Modules.PAYMENT)
    .paymentProviderService_.retrieveProvider("pp_stripe_stripe");
  const oldFetch = globalThis.fetch;
  let posts = 0,
    lose = true;
  const refunds = [];
  globalThis.fetch = async (url, opts = {}) => {
    assert.equal(opts.headers.authorization, "Bearer sk_test_nativeMerchant");
    if (opts.method === "POST") {
      posts++;
      const body = new URLSearchParams(opts.body);
      assert.equal(body.get("payment_intent"), payment.data.id);
      assert.equal(
        body.get("amount"),
        allocated
          ? posts === 1
            ? rounded
              ? "1111"
              : "1120"
            : rounded
              ? "1089"
              : "1080"
          : "1100",
      );
      assert.equal(
        opts.headers["idempotency-key"],
        body.get("metadata[merchant_partial_refund_id]"),
      );
      refunds.push({
        id: "re_partial" + payment.id.replace(/[^A-Za-z0-9]/g, "") + posts,
        livemode: false,
        payment_intent: payment.data.id,
        currency: "usd",
        amount: allocated
          ? posts === 1
            ? rounded
              ? 1111
              : 1120
            : rounded
              ? 1089
              : 1080
          : 1100,
        status: "succeeded",
        metadata: {
          merchant_partial_refund_id: body.get(
            "metadata[merchant_partial_refund_id]",
          ),
        },
      });
      if (lose) throw Error("synthetic lost acknowledgement");
      return Response.json(refunds.at(-1));
    }
    assert.equal(opts.method, "GET");
    return Response.json(
      url.includes("/payment_intents/")
        ? {
            id: payment.data.id,
            livemode: false,
            currency: "usd",
            amount_received: 2200,
            status: "succeeded",
          }
        : { data: refunds, has_more: false },
    );
  };
  try {
    const result = await executePartialRefund(container, id);
    assert.equal(result.outcome, "unknown_do_not_resubmit");
    assert.equal(posts, 1);
    await Promise.all([1, 2, 3].map(() => executePartialRefund(container, id)));
    assert.equal(posts, 1);
    // Force accounting commit failure AFTER the provider receipt is durably confirmed.
    await db.raw(
      "create function synthetic_partial_refund_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic partial refund accounting crash';end $$;create constraint trigger synthetic_partial_refund_crash after insert on merchant_partial_refund_effect deferrable initially deferred for each row execute function synthetic_partial_refund_crash()",
    );
    await assert.rejects(
      reconcilePartialRefund(container, id),
      /synthetic partial refund accounting crash/,
    );
    assert.ok(
      await db("merchant_partial_refund_confirmation").where({ id }).first(),
    );
    assert.equal(
      Number(
        (
          await db("refund")
            .where({ payment_id: payment.id })
            .count("* as n")
            .first()
        ).n,
      ),
      0,
    );
    assert.equal(posts, 1);
    await db.raw(
      "drop trigger synthetic_partial_refund_crash on merchant_partial_refund_effect;drop function synthetic_partial_refund_crash()",
    );
    process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "false";
    const recoveries = await Promise.all(
      [1, 2, 3].map(() => reconcilePartialRefund(container, id)),
    );
    assert.ok(recoveries.every((r) => r.state === "refunded"));
    assert.equal(posts, 1);
    assert.equal(
      (await reconcilePartialRefund(container, id)).state,
      "refunded",
    );
    assert.equal(
      Number(
        (await db("order_summary").where({ order_id: orderId }).first()).totals
          .refunded_total,
      ),
      allocated ? (rounded ? 11.11 : 11.2) : 11,
    );
    process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "true";
    lose = false;
    await assert.rejects(
      admitPartialRefund(container, "user_synthetic", orderId, {
        ...firstCommand,
        command_id: "f".repeat(32),
      }),
      /Reload/,
    );
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx("merchant_partial_refund_effect").insert({
          id: "mpfr_" + "0".repeat(64),
          order_id: orderId,
          effect: "{}",
          created_at: new Date(),
          transaction_id: 0,
        });
      }),
      /Confirmed partial refund required/,
    );
    if (allocated) {
      await assert.rejects(
        admitPartialRefund(container, "user_synthetic", orderId, {
          ...(await command(inspections[1])),
          refund_shipping: true,
        }),
        /Shipping absent or already reserved/,
      );
    }
    const second = await admitPartialRefund(
      container,
      "user_synthetic",
      orderId,
      await command(inspections[1]),
    );
    assert.equal(
      (await executePartialRefund(container, second.id)).state,
      "refunded",
    );
    assert.equal(posts, 2);
    assert.equal(
      Number(
        (await db("order_summary").where({ order_id: orderId }).first()).totals
          .refunded_total,
      ),
      22,
    );
    assert.equal(
      await db("refund")
        .where({ payment_id: payment.id })
        .count("* as n")
        .first()
        .then((r) => Number(r.n)),
      2,
    );
    await assert.rejects(
      db("order_summary").where({ order_id: orderId }).update({ totals: {} }),
      /Partial refund summary|Shipping original quote changed/,
    );
    await assert.rejects(
      db("merchant_partial_refund").where({ id }).update({ amount: 1 }),
    );
    assert.deepEqual(
      await db("inventory_level").select("*").orderBy("id"),
      stock,
    );
    assert.deepEqual(
      await db("capture").where({ payment_id: payment.id }).orderBy("id"),
      captures,
    );
    assert.deepEqual(
      await db("payment").where({ id: payment.id }).first(),
      payment,
    );
  } finally {
    globalThis.fetch = oldFetch;
  }
  if (allocated && !rounded)
    console.log(
      "Native allocated refund PASS: tax-inclusive/exclusive and discount-inclusive/exclusive parity with Medusa; native discounted/taxed cart and shipping -> 10.80 unit + explicit 0.40 shipping -> lost acknowledgement/accounting crash recovery -> remaining 10.80; shipping cannot be reserved twice; native total 22; no stock/capture mutation.",
    );
  if (rounded)
    console.log(
      "Native fractional paid allocations PASS: 21.775 item + 0.225 taxed shipping = 22.00 capture -> fixed 21.78/0.22 buckets -> 11.11 first refund including shipping + 10.89 remaining -> native total 22; lost response/accounting recovery and repeated shipping rejection unchanged.",
    );
  console.log(
    "Native executable partial refunds PASS: committed original Stripe capture -> two inspected refunds; durable concurrent reservation, unresolved balance block, lost-ack single POST, read-only recovery after disable, cumulative exact native accounting, no stock/capture/payment changes. Synthetic HTTP only.",
  );
};
