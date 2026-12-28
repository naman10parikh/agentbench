/**
 * Rules that must hold for any input, each tried on 1,000 generated ones: empty, long, other alphabets, emoji, cut off,
 * wrong type. The seed is fixed, so every run tries the same inputs. A broken rule prints the input that broke it.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { loadTasks } from "../tasks/index.js";
import { evaluateWithLlm } from "./evaluator.js";
import type { RunEvent } from "./observability.js";
import { runBenchmark } from "./runner.js";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));
const { create, logRun } = vi.hoisted(() => ({ create: vi.fn(), logRun: vi.fn() }));

// No real API call: the client's one method is a stand-in.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));
// A generated benchmark run reads no harness and writes no cache, no run log and no task folder.
vi.mock("./cache.js", () => ({ loadCache: () => null, saveCache: () => {} }));
vi.mock("./observability.js", () => ({ logRun }));
vi.mock("./harness-detector.js", () => ({ detectHarness: async () => ({}) }));
vi.mock("./workspace.js", () => ({ createTaskWorkspace: () => "", cleanupWorkspace: () => {} }));
afterEach(() => vi.restoreAllMocks());

const RUNS = 1000;
let state = 20261227;
/** A whole number from 0 up to but not including max (xorshift32). */
function int(max: number): number {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) % max;
}
const pick = <T>(list: readonly T[]): T => list[int(list.length)];
const WORDS = ["", "a", "rule", "0", "-1", "NaN", "null", "toString", "{", "}", '"', "\\", "\n", "\r\n"];
WORDS.push("\u{2028}", "\u{2029}", "Élan", "правило", "規則", "😀", "x".repeat(2000));
const text = () => Array.from({ length: int(6) }, () => pick(WORDS)).join(pick(["", " "]));
const show = (input: unknown) => JSON.stringify(input).replace(/x{99,}/g, "<2,000 x>");

it("scrub-public.sh: a private word left in a text, a name or the path of a link is in its list, and nothing else is", () => {
  // An invented home folder, joined here so that no home path is written in this file.
  const home = ["", "Users", "sam"].join("/");
  const pieces = ["Chairman", "CHAIRMAN", "ChairMan", "Naman's", "naman", "NAMAN_ROOT", "naman10parikh", home];
  pieces.push(`${home}/energy/x`, `"${home}"`, "energy-taupe.vercel.app", "the_complete_story.md");
  pieces.push("\xe9", "\xf0\x9f\x98", "\0"); // bytes: a Latin-1 letter, an emoji cut in half, a NUL
  const isPrivate = (s: string) =>
    /chairman|(?<![a-z0-9])naman(?![a-z0-9])/i.test(s) || /\/Users\/[\w.-]|energy-taupe|the_complete_story/.test(s);
  const holdsWord = (s: string) => /chairman|naman|energy-taupe|\/Users\/|the_complete_story/i.test(s);
  const repo = mkdtempSync(join(tmpdir(), "properties-scrub-"));
  onTestFinished(() => rmSync(repo, { recursive: true, force: true }));
  // A file is bytes in no special order, or UTF-16 text with the small or the big half of each letter first.
  const read = (bytes: Buffer, order: string) =>
    order === "bytes" ? bytes.toString("latin1") : order === "small" ? bytes.toString("utf16le") : Buffer.from(bytes).swap16().toString("utf16le");
  const files = Array.from({ length: RUNS }, (_, i) => {
    const folder = pick([".claude", "memory", "identity", "brain", "brain/chairman notes"]);
    const name = `${folder}/${i}${pick(["", "", "", " naman", "-NAMAN-", "naman10parikh", "the_complete_story"])}.${pick(["md", "sh", "js", "json", "yml", "cjs", "txt"])}`;
    mkdirSync(join(repo, folder), { recursive: true });
    if (int(8) === 0) {
      const target = pick([`${home}/a.md`, "../naman.md", "../memory/1.md", "gone.md"]);
      symlinkSync(target, join(repo, name));
      return { name, target, order: "", input: "" };
    }
    const order = pick(["bytes", "bytes", "small", "big"]);
    const parts = Array.from({ length: int(6) }, () => pick([pick(pieces), order === "bytes" ? Buffer.from(text()).toString("latin1") : text()]));
    const input = parts.join(pick(["", " ", "\n"]));
    writeFileSync(join(repo, name), order === "bytes" ? Buffer.from(input, "latin1") : order === "small" ? Buffer.from(input, "utf16le") : Buffer.from(input, "utf16le").swap16());
    return { name, target: "", order, input };
  });
  const run = spawnSync("bash", [SCRUB, repo], { encoding: "utf8" });
  const listed = new Set(run.stdout.split("\n").map((line) => line.trim().replace(/^in a name or a link: /, "")));
  for (const { name, target, order, input } of files) {
    const bytes = target ? Buffer.alloc(0) : readFileSync(join(repo, name));
    const left = target || read(order === "bytes" ? bytes : bytes.subarray(0, bytes.length & ~1), order); // sed may add one byte
    const isListed = listed.has(target ? `${name} -> ${target}` : name);
    expect(isListed || !(isPrivate(name) || isPrivate(left)), `not listed: ${show({ name, order, left, input })}`).toBe(true);
    expect(!isListed || holdsWord(name) || holdsWord(left), `listed for nothing: ${show({ name, order, left })}`).toBe(true);
  }
  expect(run.status).toBe(1);
}, 30_000);

it("evaluateWithLlm: the score is the number the judge wrote, and a reply without one from 0 to 100 has none", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const task = loadTasks()[6];
  for (let i = 0; i < RUNS; i++) {
    const score = pick([0, 100, int(101), int(1001) / 10, undefined, -1 - int(9), 101 + int(900)]);
    const json = JSON.stringify({ score: pick([score, score?.toString()]), reasoning: text() }, null, int(3));
    // The judge may add words or a code fence, and its reply may be cut off behind the score.
    const words = pick(["", "```json\n", text()]) + json.slice(0, json.length - int(14)) + text();
    const reply = { type: "text", text: words };
    const thought = { type: "thinking", thinking: text() };
    const content = pick([[reply], [thought, reply], score === undefined ? [] : [reply]]);
    create.mockResolvedValue({ content });
    const got = await evaluateWithLlm(task, text(), "stand-in-judge").catch(String);
    expect(got, show(content)).toBe(score !== undefined && score >= 0 && score <= 100 ? score : null);
  }
});

it("runner: every task reply that was paid for is in the report and the run log, and only what was judged is in the score", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const tasks = loadTasks();
  for (let i = 0; i < RUNS; i++) {
    // What the stand-in model and the stand-in judge do with each task; null is a call that fails.
    const plan = tasks.map((t) => {
      const tools = Array.from({ length: int(3) }, () => ({ type: "tool_use", name: pick(["read_file", "bash"]), input: { a: text() } }));
      const reply = int(6) === 0 ? null : { content: [{ type: "text", text: text() }, ...tools], usage: { input_tokens: 1 + int(9), output_tokens: int(9) } };
      const score = pick([null, undefined, 49, 50, int(101)]);
      return { id: t.id, hard: t.difficulty === "hard", reply, score };
    });
    const taskNumber = pick([undefined, 1 + int(tasks.length)]);
    const asked = plan.filter((t) => taskNumber === undefined || t.id === taskNumber);
    const left = [...asked];
    let now = asked[0];
    create.mockImplementation(async (request: { tools?: unknown[] }) => {
      if (request.tools) now = left.shift() ?? now;
      const answer = request.tools ? now.reply : now.score === null ? null : { content: [{ type: "text", text: now.score === undefined ? text() : JSON.stringify({ score: now.score }) }] };
      if (!answer) throw new Error("529 overloaded");
      return answer;
    });
    logRun.mockReset();
    const report = await runBenchmark({ taskNumber, useCache: false, model: "stand-in-model", verbose: false }).catch(String);
    const input = show(asked);
    const paid = asked.filter((t) => t.reply);
    const logged = logRun.mock.calls.map(([event]: RunEvent[]) => event).filter((event) => event.kind === "task");
    expect(logged.map((event) => [event.taskId, event.inputTokens, event.outputTokens]), input).toEqual(
      paid.map((t) => [t.id, t.reply?.usage.input_tokens, t.reply?.usage.output_tokens]),
    );
    if (typeof report === "string") {
      expect([paid.length, report], input).toEqual([0, expect.stringContaining("No score")]);
      continue;
    }
    const results = report.taskResults;
    expect(results.filter((r) => r.tokensUsed > 0).map((r) => r.taskId), input).toEqual(paid.map((t) => t.id));
    const notJudged = paid.filter((t) => t.hard && t.score == null).map((t) => t.id);
    expect(results.filter((r) => r.completed === null).map((r) => r.taskId), input).toEqual(notJudged);
    for (const t of paid) if (t.hard && t.score != null) expect(results.find((r) => r.taskId === t.id)?.completed, input).toBe(t.score >= 50);
    const judged = results.length - notJudged.length;
    const done = results.filter((r) => r.completed).length;
    expect(report.dimensions[0].score, input).toBe(judged === 0 ? null : Math.round((done / judged) * 100));
    expect(report.overallScore === null, input).toBe(judged === 0);
  }
});

it("mcp-server: a request gets one answer with its id, a notification none, any other line an error", async () => {
  const stdin = new PassThrough();
  Object.defineProperty(process, "stdin", { value: stdin });
  let out = "";
  const write = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => ((out += String(chunk)), true));
  await import("./mcp-server.js");
  const other = () => pick<unknown>([null, 0, -1.5, 1e300, true, [], [text()], {}, { toString: 1 }, { [text()]: 1 }]);
  const cases = Array.from({ length: RUNS }, () => {
    const targetPath = pick<unknown>([5, true, [text()], { a: 1 }]);
    const score = { name: "score-a-harness", arguments: { targetPath } };
    const params = pick<unknown>([undefined, other(), { name: text() }, { name: other() }, score]);
    const [method, answer] = pick([["tools/list", "result"], ["tools/call", "error"], ["ping", "result"], [text(), "error"]]);
    const request = { jsonrpc: "2.0", id: pick([0, int(1e9), -1.5, text()]), method, params };
    const line = JSON.stringify(request);
    const noRequest = JSON.stringify(pick([other(), text(), [request], { ...request, method: other() }]));
    return pick([
      { line, want: { id: request.id, [answer]: {} } },
      { line: JSON.stringify({ ...request, id: undefined }), want: undefined },
      { line: noRequest, want: { id: null, error: { code: -32600 } } },
      { line: line.slice(0, 1 + int(line.length - 1)), want: { id: null, error: { code: -32700 } } },
    ]);
  });
  // The input comes in pieces of any size, so one may end in the middle of a line or of a letter.
  let left = Buffer.from([...cases.map((c) => c.line), '{"id":"last","method":"tools/list"}'].join("\n"));
  for (let size = 0; left.length > 0; left = left.subarray(size)) stdin.write(left.subarray(0, (size = 1 + int(300))));
  stdin.end();
  await vi.waitFor(() => expect(out).toContain('"id":"last"'), 3000);
  write.mockRestore();
  const answers: unknown[] = out.trim().split("\n").map((l) => JSON.parse(l));
  for (const { line, want } of cases) if (want) expect(answers.shift(), show(line)).toMatchObject(want);
  expect(answers).toHaveLength(1); // the answer to the last line: no notification got one
});
