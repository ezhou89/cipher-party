// Executable replacements for rules that used to live only in agent prose.
// Each export returns a list of human-readable violations; an empty list passes.
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

export const WORKSPACE_MANIFESTS = [
  "package.json",
  "apps/web/package.json",
  "apps/worker/package.json",
  "packages/game-core/package.json",
  "packages/protocol/package.json",
];

// The UI is React DOM. Game-engine/canvas renderers are never approved.
export const BANNED_RENDER_PACKAGES = [
  "phaser",
  "pixi.js",
  "three",
  "konva",
  "react-konva",
  "@react-three/fiber",
  "babylonjs",
  "@babylonjs/core",
  "kaboom",
];

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

/**
 * Production dependencies must be listed in scripts/dependency-allowlist.json.
 * Adding one means editing that file, which makes the decision reviewable.
 */
export async function productionDependencyViolations(root, allowlist) {
  const violations = [];
  for (const manifestPath of WORKSPACE_MANIFESTS) {
    const manifest = await readJson(resolve(root, manifestPath));
    const approved = new Set(allowlist[manifest.name] ?? []);
    for (const field of ["dependencies", "devDependencies"]) {
      for (const name of Object.keys(manifest[field] ?? {})) {
        if (BANNED_RENDER_PACKAGES.includes(name)) {
          violations.push(
            `${manifestPath}: ${name} is a canvas/game-engine renderer; the UI is React DOM`,
          );
        }
      }
    }
    for (const name of Object.keys(manifest.dependencies ?? {})) {
      if (!approved.has(name)) {
        violations.push(
          `${manifestPath}: production dependency ${name} is not in scripts/dependency-allowlist.json`,
        );
      }
    }
  }
  for (const name of Object.values(allowlist).flat()) {
    if (BANNED_RENDER_PACKAGES.includes(name)) {
      violations.push(`allowlist approves banned renderer ${name}`);
    }
  }
  return violations;
}

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

/**
 * creative/source is immutable provenance: every file must be listed in
 * creative/manifest.json with its original SHA-256, and nothing else may exist.
 */
export async function creativeProvenanceViolations(root) {
  const manifest = await readJson(resolve(root, "creative/manifest.json"));
  const violations = [];
  const listed = new Set();
  for (const artifact of manifest.artifacts) {
    listed.add(artifact.repositoryPath);
    const bytes = await readFile(resolve(root, artifact.repositoryPath)).catch(
      () => null,
    );
    if (bytes === null) {
      violations.push(`${artifact.repositoryPath}: missing`);
      continue;
    }
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (
      digest !== artifact.originalSha256 ||
      bytes.byteLength !== artifact.byteLength
    ) {
      violations.push(`${artifact.repositoryPath}: differs from the original`);
    }
  }
  for (const file of await listFiles(resolve(root, "creative/source"))) {
    const path = relative(root, file).split(sep).join("/");
    if (!listed.has(path)) {
      violations.push(`${path}: not recorded in creative/manifest.json`);
    }
  }
  return violations;
}

// Root agent instructions stay small; anything enforceable belongs in code.
export const AGENT_INSTRUCTIONS_BYTE_BUDGET = 4000;
const REPOSITORY_PATH = /`([A-Za-z0-9_.-]+\/[A-Za-z0-9_./*-]+)`/gu;

/** AGENTS.md must fit its budget and every backticked repository path in it must exist. */
export async function agentInstructionViolations(
  root,
  budget = AGENT_INSTRUCTIONS_BYTE_BUDGET,
) {
  const path = resolve(root, "AGENTS.md");
  const violations = [];
  const { size } = await stat(path);
  if (size > budget) {
    violations.push(
      `AGENTS.md is ${size} bytes; the budget is ${budget}. Replace prose with a test or lint.`,
    );
  }
  const text = await readFile(path, "utf8");
  for (const [, reference] of text.matchAll(REPOSITORY_PATH)) {
    const concrete = reference.split("*")[0].replace(/\/$/u, "");
    if (concrete.includes("..")) {
      violations.push(
        `AGENTS.md references a path outside the repo: ${reference}`,
      );
      continue;
    }
    await stat(resolve(root, concrete)).catch(() =>
      violations.push(`AGENTS.md references missing path: ${reference}`),
    );
  }
  return violations;
}

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp)$/iu;
const SHIPPED_ASSET_ROOTS = ["apps/web/src", "apps/web/public"];

/**
 * Every image the web app ships must be listed in apps/web/asset-provenance.json
 * with its source and license, so unlicensed franchise art cannot slip in.
 */
export async function shippedAssetViolations(root) {
  const provenance = await readJson(
    resolve(root, "apps/web/asset-provenance.json"),
  );
  const recorded = new Map(
    provenance.assets.map((asset) => [asset.path, asset]),
  );
  const violations = [];
  for (const assetRoot of SHIPPED_ASSET_ROOTS) {
    const files = await listFiles(resolve(root, assetRoot)).catch(() => []);
    for (const file of files) {
      const path = relative(root, file).split(sep).join("/");
      if (!IMAGE_FILE.test(path)) continue;
      const entry = recorded.get(path);
      if (!entry?.source || !entry?.license) {
        violations.push(
          `${path}: shipped image needs a source and license in apps/web/asset-provenance.json`,
        );
      }
    }
  }
  return violations;
}
