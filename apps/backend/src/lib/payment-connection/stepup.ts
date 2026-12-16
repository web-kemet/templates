import type { IAuthModuleService } from "@medusajs/framework/types";
type StepupAuth = Pick<
  IAuthModuleService,
  "authenticate" | "listAuthMfa" | "verifyAuthMfaChallenge"
>;
/** One save attempt: fresh password, then this identity's newly issued native TOTP challenge.
 * No caller-selected challenge IDs, reusable proof token, recovery-code fallback or MFA bypass. */
export async function confirmFreshConnectionStepup(
  auth: StepupAuth,
  identityId: string,
  email: string,
  password: unknown,
  code: unknown,
  clock: () => number = Date.now,
) {
  try {
    if (
      !identityId ||
      typeof password !== "string" ||
      !password ||
      password.length > 128 ||
      typeof code !== "string" ||
      (code !== "" && !/^[0-9]{6,8}$/.test(code))
    )
      throw Error();
    const started = clock();
    const result = await auth.authenticate("emailpass", {
      body: { email, password },
    });
    if (!result.success || result.authIdentity?.id !== identityId)
      throw Error();
    const enabled = await auth.listAuthMfa(
      { auth_identity_id: identityId, status: "enabled" },
      { take: 2 },
    );
    const challenge = result.mfaChallenge;
    if (!challenge) {
      if (enabled.length || code) throw Error();
      return { method: "password" as const };
    }
    const expires = new Date(challenge.expires_at).getTime();
    if (
      !/^authmfachal_[A-Za-z0-9]+$/.test(challenge.id) ||
      challenge.auth_identity_id !== identityId ||
      challenge.auth_provider !== "emailpass" ||
      !Array.isArray(challenge.methods) ||
      !challenge.methods.includes("totp") ||
      challenge.completed_at != null ||
      !Number.isFinite(expires) ||
      expires <= clock() ||
      !code
    )
      throw Error();
    const completed = await auth.verifyAuthMfaChallenge({
      id: challenge.id,
      auth_identity_id: identityId,
      method: "totp",
      code,
    });
    const stamp =
        completed.completed_at == null
          ? NaN
          : new Date(completed.completed_at).getTime(),
      now = clock();
    if (
      completed.id !== challenge.id ||
      completed.auth_identity_id !== identityId ||
      completed.auth_provider !== "emailpass" ||
      !Number.isFinite(stamp) ||
      stamp < started ||
      stamp > now ||
      now - started > 120000 ||
      expires <= now
    )
      throw Error();
    return { method: "password_totp" as const };
  } catch {
    throw Error("Reauthentication required");
  }
}
