import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = fileURLToPath(new URL("../run.sh", import.meta.url));

// A copy of run.sh beside one good stand-in folder, and no tasks/index.ts at all.
describe("run.sh summary", () => {
  let root = "";

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "run-sh-summary-"));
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

  it("claims only the folders it checked", () => {
    const run = spawnSync("bash", [join(root, "run.sh")], {
      env: { ...process.env, ANTHROPIC_API_KEY: "not-a-key" },
      encoding: "utf8",
    });
    expect(run.status).toBe(0);
    expect(run.stdout).not.toContain("All tasks validated");
    expect(run.stdout).toContain("All 1 reference folder(s) checked.");
    expect(run.stdout).toContain("its tasks are in tasks/index.ts");
  });
});
