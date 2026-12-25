import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runBenchmark } from "./runner.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

// No real API call: the client's one method is a stand-in.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));

describe("runBenchmark when API calls fail", () => {
  const home = process.cwd();
  let project = "";

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), "runner-api-failure-"));
    process.chdir(project);
    create.mockReset();
  });

  afterEach(() => {
    process.chdir(home);
    rmSync(project, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("stops with the API error instead of a score when no task could run", async () => {
    create.mockRejectedValue(new Error("401 invalid x-api-key"));
    await expect(
      runBenchmark({ useCache: false, model: "stand-in-model", verbose: false }),
    ).rejects.toThrow("401 invalid x-api-key");

    const lines = readFileSync(join(project, ".agentbench", "runs.jsonl"), "utf-8").trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({ kind: "benchmark", completed: false });
  });

  it("keeps the report and warns when only some tasks could not run", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    create.mockResolvedValue({
      content: [
        { type: "text", text: '{"score": 80, "reasoning": "a stand-in reply that is long enough"}' },
        { type: "tool_use", id: "toolu_stub", name: "read_file", input: { path: "src/utils.ts" } },
      ],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
    create.mockRejectedValueOnce(new Error("529 overloaded"));

    const report = await runBenchmark({ useCache: false, model: "stand-in-model", verbose: false });
    expect(report.taskResults.filter((r) => !r.completed)).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("1 of 10 tasks could not run"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("529 overloaded"));
  });
});
