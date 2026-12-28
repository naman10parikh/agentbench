import { expect, it, onTestFinished, vi } from "vitest";
import { loadTasks } from "../tasks/index.js";
import { runBenchmark } from "./runner.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

// No real API call, and nothing written to this repository's .agentbench/.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));
vi.mock("./cache.js", () => ({ loadCache: () => null, saveCache: () => {} }));
vi.mock("./observability.js", () => ({ logRun: () => {} }));

it("gives the judge of a hard task the whole tool call, not its first 200 characters", async () => {
  const content = "// line of the solution\n".repeat(100) + "// END_OF_SOLUTION";
  create.mockImplementation(async (request: { tools?: unknown[]; messages: { content: string }[] }) => {
    if (request.tools) {
      return {
        content: [{ type: "tool_use", id: "t1", name: "write_file", input: { path: "src/routes/users.ts", content } }],
        usage: { input_tokens: 1, output_tokens: 1 },
      };
    }
    // The stand-in judge passes only a solution it can see to the end.
    const score = request.messages[0].content.includes("END_OF_SOLUTION") ? 90 : 10;
    return { content: [{ type: "text", text: JSON.stringify({ score, reasoning: "stand-in" }) }] };
  });

  const report = await runBenchmark({ taskNumber: 10, useCache: false, model: "stand-in-model", verbose: false });

  expect(create).toHaveBeenCalledTimes(2);
  expect(report.taskResults[0].completed).toBe(true);
});

it("leaves a hard task whose judge cannot be read, or cannot be reached, out of the score", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  onTestFinished(() => warn.mockRestore());
  let judges = 0;
  create.mockImplementation(async (request: { tools?: unknown[] }) => {
    if (request.tools) {
      const text = "I read the file and changed the one line that the task names.";
      return {
        content: [{ type: "text", text }, { type: "tool_use", id: "t1", name: "read_file", input: { path: "a.ts" } }],
        usage: { input_tokens: 100, output_tokens: 50 },
      };
    }
    judges++;
    if (judges === 1) return { content: [{ type: "text", text: "I cannot rate this." }] };
    if (judges === 2) throw new Error("529 overloaded");
    return { content: [{ type: "text", text: `{"score": ${judges === 3 ? 90 : 10}}` }] };
  });

  const report = await runBenchmark({ useCache: false, model: "stand-in-model", verbose: false });

  const hard = loadTasks().filter((t) => t.difficulty === "hard").map((t) => t.id);
  expect(hard.map((id) => report.taskResults.find((r) => r.taskId === id)?.completed)).toEqual([null, null, true, false]);
  expect(report.taskResults.every((r) => r.tokensUsed === 150)).toBe(true); // a paid reply is never thrown away
  expect(report.dimensions[0]).toMatchObject({ score: 88, details: "7/8 tasks completed successfully, 2 not judged" });
});
