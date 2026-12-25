import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TSX = fileURLToPath(new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url));
const CLI = fileURLToPath(new URL("./index.ts", import.meta.url));

// The real command line, in a temporary folder and with empty keys, so no paid call can be made.
describe("number options", () => {
  let project = "";
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [TSX, CLI, ...args], {
      cwd: project,
      env: { ...process.env, ANTHROPIC_API_KEY: "", E2B_API_KEY: "" },
      encoding: "utf8",
    });

  beforeAll(() => {
    project = mkdtempSync(join(tmpdir(), "number-options-"));
    writeFileSync(join(project, "README.md"), "harness notes\n");
    writeFileSync(join(project, "AGENTS.md"), "harness rules\n");
  });

  afterAll(() => rmSync(project, { recursive: true, force: true }));

  it("refuses a --limit that is not a whole number of 1 or more", () => {
    for (const limit of ["abc", "-1"]) {
      const result = run("memory-search", "harness", "--limit", limit);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`argument '${limit}' is invalid`);
    }
  }, 60_000);

  it("still takes a valid --limit", () => {
    const result = run("memory-search", "harness", "--limit", "1", "--json");
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toHaveLength(1);
  }, 60_000);

  it("refuses a --task that is not one whole number", () => {
    for (const args of [["--task", "1,2"], ["--task", "2abc"], ["sandbox-run", "--task", "1,2"]]) {
      const result = run(...args);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`argument '${args[args.length - 1]}' is invalid`);
    }
  }, 60_000);

  it("still takes a valid --task", () => {
    // It gets past the option check and stops at the missing key.
    expect(run("--task", "2").stderr).toContain("ANTHROPIC_API_KEY");
  }, 60_000);
});
