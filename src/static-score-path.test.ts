import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scoreHarness } from "./static-score.js";

describe("scoreHarness with a path", () => {
  let dir = "";

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "static-score-"));
    writeFileSync(join(dir, "CLAUDE.md"), "one\n");
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("throws for a folder that does not exist, and does not create it", async () => {
    const missing = join(dir, "missing");
    await expect(scoreHarness(missing)).rejects.toThrow("Harness folder not found");
    expect(existsSync(missing)).toBe(false);
  });

  it("throws for a file", async () => {
    await expect(scoreHarness(join(dir, "CLAUDE.md"))).rejects.toThrow("Harness folder not found");
  });

  it("still scores a folder that exists", async () => {
    expect((await scoreHarness(dir)).overallScore).toBe(5);
  });
});
