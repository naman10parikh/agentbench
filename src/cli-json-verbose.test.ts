import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TSX = fileURLToPath(new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url));
const CLI = fileURLToPath(new URL("./index.ts", import.meta.url));

describe("agentbench --json --verbose", () => {
  let dir = "";

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "cli-json-verbose-"));
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("prints only the report on stdout and the progress on stderr", () => {
    // Nothing listens on this address, so no real API call is made: the task is recorded as failed.
    const run = spawnSync(process.execPath, [TSX, CLI, "--json", "--verbose", "--task", "1"], {
      cwd: dir,
      env: { ...process.env, ANTHROPIC_API_KEY: "stub", ANTHROPIC_BASE_URL: "http://127.0.0.1:1" },
      encoding: "utf8",
    });
    expect(run.stderr).toContain("Running task 1");
    expect(JSON.parse(run.stdout).taskResults).toHaveLength(1);
  }, 60_000);
});
