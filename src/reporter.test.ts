import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { printScorecard, writeReport } from "./reporter.js";
import type { BenchmarkReport } from "./types.js";

function report(overallScore: number | null, timestamp: string): BenchmarkReport {
  return {
    version: "1.0.0",
    timestamp,
    model: "test-model",
    harnessConfig: {
      hasClaudeMd: true,
      claudeMdLines: 1,
      skillCount: 0,
      ruleCount: 0,
      hookCount: 0,
      hasSettingsJson: false,
    },
    taskResults: [],
    dimensions: [],
    overallScore,
    baselineScore: null,
    recommendations: [],
  };
}

describe("writeReport", () => {
  let dir = "";

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "agentbench-report-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps the first report when a second run finishes on the same day", () => {
    const before = writeReport(report(40, "2026-01-02T08:00:00.000Z"));
    const after = writeReport(report(70, "2026-01-02T09:00:00.000Z"));
    const score = (path: string) =>
      (JSON.parse(readFileSync(join(dir, path), "utf8")) as BenchmarkReport).overallScore;
    expect(before).toBe(".agentbench/report-2026-01-02.json");
    expect(score(before)).toBe(40);
    expect(score(after)).toBe(70);
  });
});

it("the scorecard names the tasks that were not judged, and shows no number when there is no score", () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const task = { taskName: "", tokensUsed: 1, toolsUsed: [], errorsEncountered: 0, errorsRecovered: 0, output: "", durationMs: 1 };
  const taskResults = [3, 6].map((taskId) => ({ ...task, taskId, completed: null }));
  printScorecard({ ...report(null, "2026-01-02T08:00:00.000Z"), taskResults });
  const shown = log.mock.calls.join("\n");
  log.mockRestore();
  expect(shown).toContain("HARNESS SCORE: none");
  expect(shown).toContain("not judged   task 3, 6: left out of the score");
});
