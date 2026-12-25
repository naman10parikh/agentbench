import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));

describe("scrub-public.sh", () => {
  let repo = "";

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "scrub-public-"));
    mkdirSync(join(repo, ".claude", "hooks"), { recursive: true });
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  const scrub = () => spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });

  it("fails when a private word is left in a file it does not rewrite", () => {
    writeFileSync(join(repo, ".claude", "hooks", "guard.cjs"), "// Chairman rule\n");
    const run = scrub();
    expect(run.stdout).toContain("guard.cjs");
    expect(run.status).toBe(1);
  });

  it("passes when nothing private is left", () => {
    writeFileSync(join(repo, ".claude", "hooks", "guard.cjs"), "// a plain rule\n");
    expect(scrub().status).toBe(0);
  });
});
