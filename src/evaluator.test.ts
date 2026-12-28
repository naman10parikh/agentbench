import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadTasks } from "../tasks/index.js";
import { evaluateWithLlm } from "./evaluator.js";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

// No real API call: the client's one method is a stand-in.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));

describe("evaluateWithLlm", () => {
  const task = loadTasks()[6];
  const judge = (text: string) => {
    create.mockResolvedValue({ content: [{ type: "text", text }] });
    return evaluateWithLlm(task, "agent output", "stand-in-judge");
  };

  beforeEach(() => create.mockReset());

  it("reads the score from a reply wrapped in a code fence", async () => {
    expect(await judge('```json\n{"score": 20, "reasoning": "wrong"}\n```')).toBe(20);
  });

  it("still reads a bare JSON reply", async () => {
    expect(await judge('{"score": 80, "reasoning": "good"}')).toBe(80);
  });

  it("gives no score for a reply with nothing in it", async () => {
    create.mockResolvedValue({ content: [] });
    expect(await evaluateWithLlm(task, "agent output", "stand-in-judge")).toBeNull();
  });

  it("reads the score when the text is not the first block", async () => {
    const answer = { type: "text", text: '{"score": 20}' };
    create.mockResolvedValue({ content: [{ type: "thinking", thinking: "" }, answer] });
    expect(await evaluateWithLlm(task, "agent output", "stand-in-judge")).toBe(20);
  });
});
