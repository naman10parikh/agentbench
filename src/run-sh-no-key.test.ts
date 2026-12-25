import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = fileURLToPath(new URL("../run.sh", import.meta.url));

// A copy of run.sh beside one stand-in folder, run with no API key set.
describe("run.sh without an API key", () => {
  let root = "";

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "run-sh-no-key-"));
    copyFileSync(RUN, join(root, "run.sh"));
    mkdirSync(join(root, "node_modules"));
    const dir = join(root, "tasks", "01-one");
    mkdirSync(join(dir, "workspace"), { recursive: true });
    mkdirSync(join(dir, "expected"));
    writeFileSync(join(dir, "task.json"), JSON.stringify({ name: "One", difficulty: "easy" }));
    writeFileSync(join(dir, "workspace", "a.txt"), "before\n");
    writeFileSync(join(dir, "expected", "a.txt"), "after\n");
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const run = (...args: string[]) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    return spawnSync("bash", [join(root, "run.sh"), ...args], { env, encoding: "utf8" });
  };

  it("shows the help", () => {
    const result = run("--help");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Usage: ./run.sh [options]");
  });

  it("checks the folders", () => {
    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("[01-one]");
  });
});
