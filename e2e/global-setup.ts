import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// production-csp.spec.ts exercises the real bundle in apps/web/dist. Build it
// here so a fresh or stale checkout never tests a missing or outdated bundle.
export default function globalSetup(): void {
  const path = (relative: string) =>
    fileURLToPath(new URL(relative, import.meta.url));
  execFileSync(
    process.execPath,
    [path("../apps/web/node_modules/vite/bin/vite.js"), "build"],
    { cwd: path("../apps/web/"), stdio: "inherit" },
  );
}
