import { assertProductionSecurity } from "../../../lib/production-security";

/** Registered module loader: runs during runtime initialization, not source compilation. */
export default async function productionSecurityLoader() {
  assertProductionSecurity();
}
