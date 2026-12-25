import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const RUN = fileURLToPath(new URL("../run.sh", import.meta.url));

// A copy of run.sh beside two stand-in folders, one of them with no expected output.
// The long limit is for slow machines: each run starts node several times.
describe("run.sh --json", { timeout: 60_000 }, () => {
  let root = "";

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "run-sh-json-"));
    copyFileSync(RUN, join(root, "run.sh"));
    mkdirSync(join(root, "node_modules"));
    for (const name of ["01-one", "02-two"]) {
      const dir = join(root, "tasks", name);
      mkdirSync(join(dir, "workspace"), { recursive: true });
      writeFileSync(join(dir, "task.json"), JSON.stringify({ name, difficulty: "easy" }));
      writeFileSync(join(dir, "workspace", "a.txt"), "before\n");
    }
    mkdirSync(join(root, "tasks", "01-one", "expected"));
    writeFileSync(join(root, "tasks", "01-one", "expected", "a.txt"), "after\n");
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const run = (...args: string[]) => spawnSync("bash", [join(root, "run.sh"), ...args], { encoding: "utf8" });

  const expectOnlyJson = (result: ReturnType<typeof run>) => {
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      ready: 1,
      total: 2,
      tasks: [
        { name: "01-one", ready: true },
        { name: "02-two", ready: false },
      ],
    });
  };

  it("prints only JSON on standard output", () => {
    expectOnlyJson(run("--json"));
  });

  it("prints only JSON with --verbose too", () => {
    expectOnlyJson(run("--json", "--verbose"));
  });

  it("still prints text without the flag", () => {
    expect(run().stdout).toContain("Found 2 task(s)");
  });
});
