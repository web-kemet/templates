/** CHIPS is opt-in for embedded previews; normal shops retain first-party Lax cookies. */
export function cartCookiePolicy(input: {
  host: string;
  forwardedHost: string;
  forwardedProto: string;
  embeddedPreview: boolean;
  forceSecure: boolean;
}) {
  const previewHost = [input.host, input.forwardedHost].some((host) =>
    host
      .split(",")[0]
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, "")
      .endsWith(".e2b.app"),
  );
  const embedded = input.embeddedPreview && previewHost;
  return {
    httpOnly: true,
    secure:
      input.forceSecure ||
      input.forwardedProto.split(",")[0].trim() === "https" ||
      embedded,
    sameSite: embedded ? ("none" as const) : ("lax" as const),
    partitioned: embedded,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}
