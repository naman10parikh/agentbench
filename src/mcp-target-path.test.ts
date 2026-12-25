import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

describe("score-a-harness targetPath", () => {
  it("answers with an error for a folder that does not exist, and does not create it", () => {
    const base = mkdtempSync(join(tmpdir(), "agentbench-target-"));
    try {
      const targetPath = join(base, "mistyped");
      const call = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "score-a-harness", arguments: { targetPath } },
      };
      const run = spawnSync(process.execPath, ["--import", "tsx", "src/mcp-server.ts"], {
        cwd: ROOT,
        input: JSON.stringify(call) + "\n",
        encoding: "utf8",
      });
      const reply = JSON.parse(run.stdout) as { result?: unknown; error?: { message: string } };
      expect(reply.result).toBeUndefined();
      expect(reply.error?.message).toContain("Not a folder");
      expect(existsSync(targetPath)).toBe(false);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  }, 30_000);
});
