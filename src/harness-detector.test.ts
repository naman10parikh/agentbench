import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectHarness } from "./harness-detector.js";

describe("detectHarness with a compare path", () => {
  let dir = "";

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "harness-detector-"));
    writeFileSync(join(dir, "OTHER.md"), "one\ntwo");
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("throws when the compare file does not exist", async () => {
    await expect(detectHarness(join(dir, "MISSING.md"))).rejects.toThrow("Compare file not found");
  });

  it("reads a compare file that exists", async () => {
    const harness = await detectHarness(join(dir, "OTHER.md"));
    expect(harness.hasClaudeMd).toBe(true);
    expect(harness.claudeMdLines).toBe(2);
  });
});
