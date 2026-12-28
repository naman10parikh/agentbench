/**
 * Rules that must hold for any input, each tried on 1,000 generated ones: empty, long, other alphabets, emoji, cut off,
 * wrong type. The seed is fixed, so every run tries the same inputs. A broken rule prints the input that broke it.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { loadTasks } from "../tasks/index.js";
import { evaluateWithLlm } from "./evaluator.js";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));
const { create } = vi.hoisted(() => ({ create: vi.fn() }));

// No real API call: the client's one method is a stand-in.
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));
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

it("scrub-public.sh: a file that still holds a private word is in its list of files to clean", () => {
  // An invented home folder, joined here so that no home path is written in this file.
  const home = ["", "Users", "sam"].join("/");
  const pieces = ["Chairman", "CHAIRMAN", "ChairMan", "Naman's", "naman", "NAMAN_ROOT", "naman10parikh", home];
  pieces.push(`${home}/energy/x`, `"${home}"`, "energy-taupe.vercel.app", "the_complete_story.md");
  pieces.push("\xe9", "\xf0\x9f\x98", "\0"); // bytes: a Latin-1 letter, an emoji cut in half, a NUL
  const isPrivate = (s: string) =>
    /chairman|(?<![a-z0-9])naman(?![a-z0-9])/i.test(s) || /\/Users\/[\w.-]|energy-taupe|the_complete_story/.test(s);
  const repo = mkdtempSync(join(tmpdir(), "properties-scrub-"));
  onTestFinished(() => rmSync(repo, { recursive: true, force: true }));
  const files = Array.from({ length: RUNS }, (_, i) => {
    const folder = pick([".claude", "memory", "identity", "brain"]);
    const name = `${folder}/${i}.${pick(["md", "sh", "js", "json", "yml", "cjs", "txt"])}`;
    const parts = Array.from({ length: int(6) }, () => pick([pick(pieces), Buffer.from(text()).toString("latin1")]));
    const input = parts.join(pick(["", " ", "\n"]));
    mkdirSync(join(repo, folder), { recursive: true });
    writeFileSync(join(repo, name), input, "latin1");
    return { name, input };
  });
  const run = spawnSync("bash", [SCRUB, repo], { encoding: "utf8" });
  const listed = new Set(run.stdout.split("\n").map((line) => line.trim()));
  for (const { name, input } of files) {
    const left = readFileSync(join(repo, name), "latin1");
    expect(listed.has(name) || !isPrivate(left), `${name} held ${show(input)}`).toBe(true);
  }
  expect(run.status).toBe(1);
}, 30_000);

it("evaluateWithLlm: the score is the number the judge wrote, and a reply without one counts as 50", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const task = loadTasks()[6];
  for (let i = 0; i < RUNS; i++) {
    const score = pick([0, 100, int(101), int(1001) / 10, undefined]);
    const json = JSON.stringify({ score: pick([score, score?.toString()]), reasoning: text() }, null, int(3));
    // The judge may add words or a code fence, and its reply may be cut off behind the score.
    const words = pick(["", "```json\n", text()]) + json.slice(0, json.length - int(14)) + text();
    const reply = { type: "text", text: words };
    const thought = { type: "thinking", thinking: text() };
    const content = pick([[reply], [thought, reply], score === undefined ? [] : [reply]]);
    create.mockResolvedValue({ content });
    const got = await evaluateWithLlm(task, text(), "stand-in-judge").catch(String);
    expect(got, show(content)).toBe(score ?? 50);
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
    const [method, answer] = pick([["tools/list", "result"], ["tools/call", "error"], [text(), "error"]]);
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
