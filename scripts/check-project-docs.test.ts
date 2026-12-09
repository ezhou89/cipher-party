import { describe, expect, it } from "vitest";
import { verifyProjectRules } from "./check-project-docs.mjs";

describe("verifyProjectRules", () => {
  it("passes for this repository", async () => {
    expect(await verifyProjectRules(process.cwd())).toEqual([]);
  });
});
