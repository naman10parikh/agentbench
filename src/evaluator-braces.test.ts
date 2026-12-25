import { describe, expect, it, vi } from "vitest";
import { loadTasks } from "../tasks/index.js";
import { evaluateWithLlm } from "./evaluator.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

// No real API call: the client's one method is a stand-in.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));

describe("evaluateWithLlm on a reply that is more than one JSON object", () => {
  const judge = (text: string) => {
    create.mockResolvedValue({ content: [{ type: "text", text }] });
    return evaluateWithLlm(loadTasks()[6], "agent output", "stand-in-judge");
  };

  it("reads the score when the judge quotes code with braces first", async () => {
    expect(await judge('The code `if (x) { return }` is wrong. {"score": 10, "reasoning": "wrong"}')).toBe(10);
  });

  it("reads the score when the reply is cut off", async () => {
    expect(await judge('{"score": 10, "reasoning": "the change does not')).toBe(10);
  });

  it("still gives 50 when there is no score", async () => {
    expect(await judge("I cannot rate this.")).toBe(50);
  });
});
