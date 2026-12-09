import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  agentInstructionViolations,
  creativeProvenanceViolations,
  productionDependencyViolations,
  shippedAssetViolations,
} from "./agent-rules.mjs";

export async function verifyProjectRules(root) {
  const allowlist = JSON.parse(
    await readFile(resolve(root, "scripts/dependency-allowlist.json"), "utf8"),
  );
  return [
    ...(await agentInstructionViolations(root)),
    ...(await creativeProvenanceViolations(root)),
    ...(await productionDependencyViolations(root, allowlist)),
    ...(await shippedAssetViolations(root)),
  ];
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(import.meta.filename)
) {
  const violations = await verifyProjectRules(process.cwd());
  for (const violation of violations) console.error(violation);
  if (violations.length > 0) process.exit(1);
  console.log(
    "Agent instructions, provenance, dependencies, and shipped assets verified",
  );
}
