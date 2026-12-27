"use server";
import { randomBytes } from "node:crypto";
import { merchantLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "./medusa-admin";
import { revalidatePath } from "next/cache";
import {
  fiscalIdentityFields,
  parseFiscalSetup,
  type FiscalSetupState,
  type FiscalIdentity,
} from "./saudi-fiscal-state";
export async function updateSaudiFiscalSetup(
  previous: FiscalSetupState,
  form: FormData,
): Promise<FiscalSetupState> {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const failed: FiscalSetupState = {
    status: parseFiscalSetup(previous.status),
    key: previous.key,
    draft: previous.draft,
    attempt:
      Number.isSafeInteger(previous.attempt) && previous.attempt < 100000
        ? previous.attempt + 1
        : 1,
    notice: "error",
  };
  if (previous.notice === "error") return failed;
  try {
    const operation = form.get("operation"),
      password = form.get("password"),
      mfa_code = form.get("mfa_code") ?? "";
    if (
      !["prepare", "enroll", "retire"].includes(String(operation)) ||
      typeof password !== "string" ||
      !password ||
      password.length > 128 ||
      typeof mfa_code !== "string" ||
      (mfa_code !== "" && !/^\d{6,8}$/.test(mfa_code)) ||
      form.get("consent") !== "yes"
    )
      throw Error();
    let payload: Record<string, unknown> = { operation, password, mfa_code };
    if (operation === "prepare") {
      const identity = Object.fromEntries(
        fiscalIdentityFields.map((field) => [field, form.get(field)]),
      );
      // Preserve bounded business details only. Password, OTP and MFA never enter state.
      failed.draft = Object.fromEntries(
        fiscalIdentityFields
          .filter(
            (f) =>
              typeof identity[f] === "string" &&
              (identity[f] as string).length <= 500,
          )
          .map((f) => [f, identity[f]]),
      ) as Partial<FiscalIdentity>;
      if (!/^[a-f0-9]{32}$/.test(previous.key)) throw Error();
      for (const field of fiscalIdentityFields)
        if (
          typeof identity[field] !== "string" ||
          !(identity[field] as string).trim() ||
          (identity[field] as string).length >
            (field === "registered_address" ? 500 : 200)
        )
          throw Error();
      payload = {
        ...payload,
        key: previous.key,
        identity,
        confirmation: "prepare_simulation_identity",
      };
    } else {
      const version = form.get("version");
      const identity = previous.status.identities.find(
        (i) => i.version === version && !i.retired,
      );
      if (!identity) throw Error();
      payload = {
        ...payload,
        version,
        confirmation:
          operation === "enroll"
            ? "enroll_simulation_only"
            : "retire_simulation_identity",
      };
      if (operation === "enroll") {
        const otp = form.get("otp");
        if (
          !previous.status.enrollment_enabled ||
          identity.state !== "not_started" ||
          typeof otp !== "string" ||
          !/^\d{6}$/.test(otp)
        )
          throw Error();
        payload.otp = otp;
      }
    }
    const status = parseFiscalSetup(
      await admin("/saudi-fiscal-onboarding", payload),
    );
    revalidatePath(`/${locale}/settings/invoicing`);
    return {
      status,
      key: randomBytes(16).toString("hex"),
      attempt: failed.attempt,
      notice: "saved",
    };
  } catch {
    return failed;
  }
}
