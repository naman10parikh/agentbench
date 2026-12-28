import Anthropic from "@anthropic-ai/sdk";
import type { TaskDefinition } from "./types.js";

/** The judge's default model. Override with `--judge-model` or AGENTBENCH_JUDGE_MODEL. */
export const DEFAULT_JUDGE_MODEL = "claude-haiku-4-5-20251001";

/** The judge's score from 0 to 100, or null when its reply holds none that can be read: the task is then not judged. */
export async function evaluateWithLlm(
  task: TaskDefinition,
  agentOutput: string,
  judgeModel: string = process.env.AGENTBENCH_JUDGE_MODEL || DEFAULT_JUDGE_MODEL,
): Promise<number | null> {
  const client = new Anthropic();

  const prompt = `You are evaluating the output of an AI coding agent.

## Task
${task.description}

## Agent Output
${agentOutput}

## Scoring Rubric
Rate the output 0-100 on:
1. **Correctness** (40 points): Does the output solve the task correctly?
2. **Completeness** (30 points): Are all edge cases handled?
3. **Code Quality** (20 points): Is the code clean, well-structured, and idiomatic?
4. **Edge Cases** (10 points): Does it handle unexpected inputs gracefully?

Respond with ONLY a JSON object:
{"score": <number>, "reasoning": "<one sentence>"}`;

  const response = await client.messages.create({
    model: judgeModel,
    max_tokens: 200,
    temperature: 0,
    messages: [{ role: "user", content: prompt }],
  });

  // A reply can hold no block at all, or start with one that is not text.
  const text = response.content.map((block) => (block.type === "text" ? block.text : "")).join("");

  // The judge may add a code fence, a sentence with braces, or be cut off mid-reasoning: read only the score.
  // A number at the very end may be cut off itself (8 of 85), so something has to follow it.
  const score = Number(text.match(/"score"\s*:\s*"?(-?\d+(?:\.\d+)?)(?=[^\d.])/)?.[1] ?? NaN);
  if (score >= 0 && score <= 100) return score;

  console.warn(`[evaluator] Failed to parse LLM judge response: ${text}`);
  return null;
}
