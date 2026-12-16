/** Server-invoked transport. Partial MFA tokens/challenge IDs never leave this call for a browser cookie. */
export async function merchantLoginFlow(
  base: string,
  email: string,
  password: string,
  code: string,
  transport: typeof fetch = fetch,
) {
  try {
    if (code !== "" && !/^[0-9]{6,8}$/.test(code)) throw Error();
    const post = async (path: string, data: unknown, token?: string) => {
      const response = await transport(`${base}${path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(data),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw Error();
      }
      return (await response.json()) as Record<string, unknown>;
    };
    const result = await post("/auth/user/emailpass", { email, password });
    const token = result.token;
    if (
      typeof token !== "string" ||
      !token ||
      token.length > 16384 ||
      /\s/.test(token) ||
      result.verification_required
    )
      throw Error();
    if (result.mfa_required === true) {
      const c = result.mfa_challenge as Record<string, unknown> | undefined;
      if (
        !c ||
        typeof c.id !== "string" ||
        !/^authmfachal_[A-Za-z0-9]+$/.test(c.id) ||
        !Array.isArray(c.methods) ||
        !c.methods.includes("totp") ||
        !code ||
        c.completed_at != null ||
        typeof c.expires_at !== "string" ||
        !Number.isFinite(Date.parse(c.expires_at)) ||
        Date.parse(c.expires_at) <= Date.now()
      )
        throw Error();
      const completed = await post(
        `/auth/mfa/challenges/${c.id}/verify`,
        { method: "totp", code },
        token,
      );
      if (
        typeof completed.token !== "string" ||
        !completed.token ||
        completed.token.length > 16384 ||
        /\s/.test(completed.token) ||
        completed.mfa_required ||
        completed.verification_required
      )
        throw Error();
      return completed.token;
    }
    if (
      result.mfa_challenge ||
      (result.mfa_required !== undefined && result.mfa_required !== false) ||
      code
    )
      throw Error();
    return token;
  } catch {
    throw Error("Login failed");
  }
}
