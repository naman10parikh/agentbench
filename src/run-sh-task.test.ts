import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = fileURLToPath(new URL("../run.sh", import.meta.url));

// A copy of run.sh beside small stand-in folders. The empty node_modules stops it from installing anything.
describe("run.sh --task", () => {
  let root = "";

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "run-sh-task-"));
    copyFileSync(RUN, join(root, "run.sh"));
    mkdirSync(join(root, "node_modules"));
    for (const name of ["01-one", "02-two", "10-ten"]) {
      const dir = join(root, "tasks", name);
      mkdirSync(join(dir, "workspace"), { recursive: true });
      mkdirSync(join(dir, "expected"));
      writeFileSync(join(dir, "task.json"), JSON.stringify({ name, difficulty: "easy" }));
      writeFileSync(join(dir, "workspace", "a.txt"), "before\n");
      writeFileSync(join(dir, "expected", "a.txt"), "after\n");
    }
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it.each([
    ["1", "01-one"],
    ["01", "01-one"],
    ["10", "10-ten"],
  ])("--task %s checks only %s", (task, folder) => {
    const run = spawnSync("bash", [join(root, "run.sh"), "--task", task], {
      env: { ...process.env, ANTHROPIC_API_KEY: "not-a-key" },
      encoding: "utf8",
    });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("Found 1 task(s)");
    expect(run.stdout).toContain(`[${folder}]`);
  });
});
