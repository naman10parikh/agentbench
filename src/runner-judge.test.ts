import { expect, it, vi } from "vitest";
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
