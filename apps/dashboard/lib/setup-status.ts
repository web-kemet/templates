// Configuration evidence only. Never interprets it as payment/deployment readiness.
export const setupStepIds = [
  "branding",
  "commerce",
  "shipping",
  "catalog",
] as const;
export type SetupStepId = (typeof setupStepIds)[number];
export type SetupState = "configured" | "needs_setup" | "unavailable";
export function setupStatus(raw: unknown): Record<SetupStepId, SetupState> {
  const unknown = (): Record<SetupStepId, SetupState> => ({
    branding: "unavailable",
    commerce: "unavailable",
    shipping: "unavailable",
    catalog: "unavailable",
  });
  if (
    !raw ||
    typeof raw !== "object" ||
    !("steps" in raw) ||
    !Array.isArray(raw.steps) ||
    raw.steps.length !== setupStepIds.length
  )
    return unknown();
  const result = unknown(),
    seen = new Set<string>();
  for (const step of raw.steps) {
    if (
      !step ||
      typeof step !== "object" ||
      !setupStepIds.includes(step.id) ||
      seen.has(step.id) ||
      !["configured", "needs_setup", "unavailable"].includes(step.state)
    )
      return unknown();
    seen.add(step.id);
    result[step.id as SetupStepId] = step.state;
  }
  return result;
}
