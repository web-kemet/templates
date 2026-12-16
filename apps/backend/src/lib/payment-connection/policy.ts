export function draftSaveAllowed(
  state: unknown,
  revision: unknown,
  expected: unknown,
) {
  return (
    (state === "disabled" || state === "configured") &&
    Number.isSafeInteger(revision) &&
    Number(revision) >= 0 &&
    Number(revision) < 2147483647 &&
    revision === expected
  );
}
export function draftProjection(row?: {
  revision: number;
  state: string;
  credential_version_id?: string | null;
}) {
  return {
    revision: row?.revision ?? 0,
    credential_present: Boolean(row?.credential_version_id),
    state: row?.state ?? "disabled",
    verification: "not_verified",
    activation_allowed: false,
    draft_only: true,
  };
}
/** Draft-only withdrawal, not a live-payment stop/drain coordinator. */
export function draftDisableAllowed(
  state: unknown,
  revision: unknown,
  expected: unknown,
  credential: unknown,
) {
  return (
    state === "configured" &&
    draftSaveAllowed(state, revision, expected) &&
    typeof credential === "string" &&
    /^gcv_[A-Za-z0-9]+$/.test(credential)
  );
}
