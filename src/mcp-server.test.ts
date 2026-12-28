import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

interface Reply {
  id?: number | null;
  error?: { code: number };
}

function serve(lines: string[]) {
  const run = spawnSync(process.execPath, ["--import", "tsx", "src/mcp-server.ts"], {
    cwd: ROOT,
    input: lines.join("\n"), // no newline at the end: the last line is read when stdin ends
    encoding: "utf8",
  });
  const replies = run.stdout.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Reply);
  return { status: run.status, ids: replies.map((r) => r.id), codes: replies.map((r) => r.error?.code) };
}

const call = (id: number, params: unknown) => JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params });

describe("mcp-server", () => {
  it("sends no reply to a notification", () => {
    const { status, ids } = serve([
      '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}',
      '{"jsonrpc":"2.0","method":"notifications/initialized"}',
      '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
    ]);
    expect(status).toBe(0);
    expect(ids).toEqual([1, 2]);
  }, 30_000);

  it("answers a line that is no request with -32600 and id null, and goes on", () => {
    const { status, ids, codes } = serve([
      "null",
      "12",
      "[]",
      '{"jsonrpc":"2.0","id":1,"method":"tools/call"}',
      '{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}}',
      '{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
    ]);
    expect(status).toBe(0);
    expect(ids).toEqual([null, null, null, 1, 2]);
    expect(codes).toEqual([-32600, -32600, -32600, -32602, undefined]);
  }, 30_000);

  it("answers a broken line or a wrong call with an error, never with a score, and goes on", () => {
    const { status, ids, codes } = serve([
      '{"jsonrpc":',
      call(1, { name: "toString" }),
      call(2, { name: { toString: 1 } }),
      call(3, { name: "score-a-harness", arguments: { targetPath: ["a"] } }),
      '{"jsonrpc":"2.0","id":4,"method":"toString"}',
      '{"jsonrpc":"2.0","id":5,"method":"tools/list"}',
    ]);
    expect(status).toBe(0);
    expect(ids).toEqual([null, 1, 2, 3, 4, 5]);
    expect(codes).toEqual([-32700, -32602, -32602, -32602, -32601, undefined]);
  }, 30_000);

  it("reads a request whose text holds U+2028 or U+2029 as one line", () => {
    const { ids, codes } = serve(
      ["\u{2028}", "\u{2029}"].map((separator, id) =>
        call(id, { name: "score-a-harness", arguments: { targetPath: `no${separator}such` } }),
      ),
    );
    expect(ids).toEqual([0, 1]);
    expect(codes).toEqual([-32603, -32603]); // "Not a folder"
  }, 30_000);
});
