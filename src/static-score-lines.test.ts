import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scoreHarness } from "./static-score.js";

const dirs: string[] = [];

function harnessWith(claudeMd: string): string {
  const dir = mkdtempSync(join(tmpdir(), "agentbench-lines-"));
  dirs.push(dir);
  writeFileSync(join(dir, "CLAUDE.md"), claudeMd);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("CLAUDE.md line count", () => {
  it.each([
    [19, 5],
    [20, 15],
    [59, 15],
    [60, 25],
  ])("%i lines ending in a newline score %i", async (lines, points) => {
    const result = await scoreHarness(harnessWith("rule\n".repeat(lines)));
    expect(result.harnessSummary.claudeMdLines).toBe(lines);
    expect(result.breakdown.find((d) => d.dimension === "CLAUDE.md")!.score).toBe(points);
  });

  it("counts the last line when the file has no final newline", async () => {
    const result = await scoreHarness(harnessWith("one\ntwo"));
    expect(result.harnessSummary.claudeMdLines).toBe(2);
  });
});
