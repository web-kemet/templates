import chromium, { inflate } from "@sparticuz/chromium";
import { chromium as playwright } from "@playwright/test";
import { fileURLToPath } from "node:url";

export async function launchBrowser(extraArgs = []) {
  // npm-only sandbox: bundle's Linux runtime supplies NSS/NSPR missing on minimal hosts.
  if (process.platform === "linux") {
    await inflate(
      fileURLToPath(
        new URL(
          "../bin/al2023.tar.br",
          import.meta.resolve("@sparticuz/chromium"),
        ),
      ),
    );
  }
  return playwright.launch({
    executablePath:
      process.env.CHROME_PATH || (await chromium.executablePath()),
    args: [
      ...extraArgs,
      ...chromium.args.filter(
        (arg) =>
          ![
            "--disable-web-security",
            "--allow-running-insecure-content",
          ].includes(arg),
      ),
    ],
    headless: true,
    env: {
      ...process.env,
      LD_LIBRARY_PATH: ["/tmp/al2023/lib", process.env.LD_LIBRARY_PATH]
        .filter(Boolean)
        .join(":"),
    },
  });
}
