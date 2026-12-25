import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function serve(lines: string[]) {
  const run = spawnSync(process.execPath, ["--import", "tsx", "src/mcp-server.ts"], {
    cwd: ROOT,
    input: lines.join("\n") + "\n",
    encoding: "utf8",
  });
  const replies = run.stdout.split("\n").filter(Boolean).map((l) => JSON.parse(l) as { id?: number });
  return { status: run.status, ids: replies.map((r) => r.id) };
}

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

  it("stays up after a line that is not an object", () => {
    const { status, ids } = serve(["null", '{"jsonrpc":"2.0","id":2,"method":"tools/list"}']);
    expect(status).toBe(0);
    expect(ids).toEqual([-1, 2]);
  }, 30_000);
});
