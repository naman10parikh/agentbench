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

  it("gives no score when there is none, when it is outside 0 to 100, or when the number itself may be cut off", async () => {
    expect(await judge("I cannot rate this.")).toBeNull();
    expect(await judge('{"score": 850, "reasoning": "good"}')).toBeNull();
    expect(await judge('{"score": -1, "reasoning": "bad"}')).toBeNull();
    expect(await judge('{"score": 8')).toBeNull(); // the start of 85
    expect(await judge('{"score": 8}')).toBe(8);
  });
});
