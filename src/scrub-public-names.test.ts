import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));

describe("scrub-public.sh on names", () => {
  let repo = "";

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "scrub-public-names-"));
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  const scrub = (text: string) => {
    writeFileSync(join(repo, "CLAUDE.md"), text);
    return spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });
  };

  it.each(["Ask naman first.\n", "Ask NAMAN first.\n", "NAMAN_ROOT=1\n", "A ChairMan rule.\n"])(
    "fails and names the file for %j",
    (text) => {
      const run = scrub(text);
      expect(run.stdout).toContain("CLAUDE.md");
      expect(run.status).toBe(1);
    },
  );

  it("says that customer names were not checked, and passes a clean file", () => {
    const run = scrub("Call GET /users/1/posts.\n");
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("NOT CHECKED: customer names");
  });
});
