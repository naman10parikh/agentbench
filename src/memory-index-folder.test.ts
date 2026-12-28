import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { searchRepo } from "./memory-index.js";
import { scoreHarness } from "./static-score.js";

describe("memory search in a folder whose name reads as a pattern", () => {
  let base = "";

  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), "memory-index-folder-"));
  });

  afterAll(() => rmSync(base, { recursive: true, force: true }));

  it("counts the skills and rules in a folder whose name holds a backslash", async () => {
    const root = join(base, "a\\score");
    for (const folder of ["skills", "rules"]) {
      mkdirSync(join(root, ".claude", folder, "deep"), { recursive: true });
      writeFileSync(join(root, ".claude", folder, "deep", "one.md"), "a rule\n");
    }
    expect((await scoreHarness(root)).harnessSummary).toMatchObject({ skillCount: 1, ruleCount: 1 });
  });

  it.each(["agentbench (1)", "[old] notes", "a{b,c}", "x|y", "agentbench\\main", "\\", "!a"])("finds the note in %s", (name) => {
    const root = join(base, name);
    mkdirSync(join(root, "memory"), { recursive: true });
    writeFileSync(join(root, "memory", "note.md"), "the harness rule\n");
    expect(searchRepo(root, "harness").map((hit) => hit.path)).toEqual([join("memory", "note.md")]);
  });
});
