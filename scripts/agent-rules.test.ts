import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ESLint } from "eslint";
import { afterEach, describe, expect, it } from "vitest";
import {
  agentInstructionViolations,
  creativeProvenanceViolations,
  productionDependencyViolations,
  shippedAssetViolations,
  WORKSPACE_MANIFESTS,
} from "./agent-rules.mjs";

const root = process.cwd();
const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((path) => rm(path, { force: true, recursive: true })),
  );
});

async function fixture(files: Record<string, string>): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "cipher-party-rules-"));
  temporaryRoots.push(directory);
  for (const [path, contents] of Object.entries(files)) {
    await mkdir(join(directory, path, ".."), { recursive: true });
    await writeFile(join(directory, path), contents);
  }
  return directory;
}

async function allowlist(): Promise<Record<string, string[]>> {
  return JSON.parse(
    await readFile(join(root, "scripts/dependency-allowlist.json"), "utf8"),
  );
}

function manifests(overrides: Record<string, object> = {}) {
  return Object.fromEntries(
    WORKSPACE_MANIFESTS.map((path, index) => [
      path,
      JSON.stringify(overrides[path] ?? { name: `pkg-${index}` }),
    ]),
  );
}

describe("production dependencies", () => {
  it("match the reviewed allowlist in this repository", async () => {
    expect(
      await productionDependencyViolations(root, await allowlist()),
    ).toEqual([]);
  });

  it("reject an unapproved production dependency", async () => {
    const directory = await fixture(
      manifests({
        "apps/web/package.json": {
          name: "@cipher-party/web",
          dependencies: { react: "1", lodash: "1" },
        },
      }),
    );
    expect(
      await productionDependencyViolations(directory, {
        "@cipher-party/web": ["react"],
      }),
    ).toEqual([
      "apps/web/package.json: production dependency lodash is not in scripts/dependency-allowlist.json",
    ]);
  });

  it("reject canvas and game-engine renderers even as dev dependencies", async () => {
    const directory = await fixture(
      manifests({
        "apps/web/package.json": {
          name: "@cipher-party/web",
          devDependencies: { phaser: "3" },
        },
      }),
    );
    expect(await productionDependencyViolations(directory, {})).toEqual([
      "apps/web/package.json: phaser is a canvas/game-engine renderer; the UI is React DOM",
    ]);
  });
});

describe("creative provenance", () => {
  it("keeps every creative/source original byte-identical to its manifest", async () => {
    expect(await creativeProvenanceViolations(root)).toEqual([]);
  });

  it("rejects edited and unrecorded source files", async () => {
    const directory = await fixture({
      "creative/manifest.json": JSON.stringify({
        artifacts: [
          {
            repositoryPath: "creative/source/a/original.md",
            originalSha256:
              "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            byteLength: 0,
          },
        ],
      }),
      "creative/source/a/original.md": "rewritten",
      "creative/source/a/extra.md": "",
    });
    expect(await creativeProvenanceViolations(directory)).toEqual([
      "creative/source/a/original.md: differs from the original",
      "creative/source/a/extra.md: not recorded in creative/manifest.json",
    ]);
  });
});

describe("root agent instructions", () => {
  it("fit the byte budget and reference only existing paths", async () => {
    expect(await agentInstructionViolations(root)).toEqual([]);
  });

  it("reject prose growth and dangling references", async () => {
    const directory = await fixture({
      "AGENTS.md":
        "Read `docs/missing.md` and `scripts/` first.\n" + "x".repeat(80),
      "scripts/keep.mjs": "",
    });
    expect(await agentInstructionViolations(directory, 50)).toEqual([
      expect.stringMatching(/^AGENTS\.md is \d+ bytes; the budget is 50\./u),
      "AGENTS.md references missing path: docs/missing.md",
    ]);
  });
});

describe("architecture lint rules", () => {
  const eslint = new ESLint({ cwd: root });

  async function messages(path: string, code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, {
      filePath: join(root, path),
    });
    return result!.messages.map((message) => message.ruleId ?? message.message);
  }

  it("keep game rules out of the web client while allowing types", async () => {
    expect(
      await messages(
        "apps/web/src/probe.ts",
        'import { applyGameAction } from "@cipher-party/game-core";\nvoid applyGameAction;\n',
      ),
    ).toContain("no-restricted-imports");
    expect(
      await messages(
        "apps/web/src/probe.ts",
        'import type { TeamId } from "@cipher-party/game-core";\nexport type T = TeamId;\n',
      ),
    ).toEqual([]);
  });

  it("reject canvas rendering in the web client", async () => {
    expect(
      await messages(
        "apps/web/src/probe.tsx",
        "export const Board = () => <canvas />;\n",
      ),
    ).toContain("no-restricted-syntax");
    expect(
      await messages(
        "apps/web/src/probe.ts",
        "export const draw = (el: HTMLCanvasElement) => el.getContext('2d');\n",
      ),
    ).toContain("no-restricted-syntax");
  });

  it("keep game-core deterministic", async () => {
    const path = "packages/game-core/src/probe.ts";
    expect(await messages(path, "export const r = Math.random();\n")).toContain(
      "no-restricted-properties",
    );
    expect(await messages(path, "export const t = Date.now();\n")).toContain(
      "no-restricted-properties",
    );
    expect(await messages(path, "export const d = new Date();\n")).toContain(
      "no-restricted-syntax",
    );
  });

  it("forbid runtime logging and creative/source imports in shipped code", async () => {
    expect(
      await messages("apps/worker/src/probe.ts", "console.log('seat');\n"),
    ).toContain("no-console");
    expect(
      await messages(
        "apps/worker/src/probe.ts",
        'import x from "../../../creative/source/a/b.json";\nexport default x;\n',
      ),
    ).toContain("no-restricted-imports");
    expect(
      await messages(
        "apps/web/src/probe.ts",
        'import x from "../../../creative/source/a/b.json";\nexport default x;\n',
      ),
    ).toContain("no-restricted-imports");
  });
});

describe("shipped assets", () => {
  it("have recorded provenance in this repository", async () => {
    expect(await shippedAssetViolations(root)).toEqual([]);
  });

  it("reject an image without a source and license", async () => {
    const directory = await fixture({
      "apps/web/asset-provenance.json": JSON.stringify({
        assets: [
          {
            path: "apps/web/public/ok.png",
            source: "original",
            license: "MIT",
          },
          { path: "apps/web/src/half.svg", source: "original" },
        ],
      }),
      "apps/web/public/ok.png": "",
      "apps/web/src/half.svg": "",
      "apps/web/src/hero.webp": "",
      "apps/web/src/notes.txt": "",
    });
    expect((await shippedAssetViolations(directory)).sort()).toEqual([
      "apps/web/src/half.svg: shipped image needs a source and license in apps/web/asset-provenance.json",
      "apps/web/src/hero.webp: shipped image needs a source and license in apps/web/asset-provenance.json",
    ]);
  });
});
