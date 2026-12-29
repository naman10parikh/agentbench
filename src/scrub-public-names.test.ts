import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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

  it.each(["memory/naman-notes.md", "memory/Chairman Prompts/a.md", "brain/the_complete_story.md"])("fails and names %s for its name", (name) => {
    mkdirSync(join(repo, name, ".."), { recursive: true });
    writeFileSync(join(repo, name), "a plain note\n");
    const run = scrub("A rule.\n");
    expect(run.stdout).toContain(name);
    expect(run.status).toBe(1);
  });

  it("fails and names a link that leads to a home folder", () => {
    mkdirSync(join(repo, "memory"));
    symlinkSync(["", "Users", "sam", "notes.md"].join("/"), join(repo, "memory", "latest.md"));
    const run = scrub("A rule.\n");
    expect(run.stdout).toContain("memory/latest.md -> ");
    expect(run.status).toBe(1);
  });

  it("does not call a folder clean when it looked at nothing in it, or could not read a file", () => {
    writeFileSync(join(repo, "README.md"), "Ask Naman first.\n");
    const run = spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });
    expect(run.stdout).toContain("nothing was checked");
    expect(run.status).toBe(1);

    mkdirSync(join(repo, "memory")); // an empty folder is no file either
    expect(spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" }).status).toBe(1);
    writeFileSync(join(repo, "memory", "a.md"), "Ask Naman first.\n");
    chmodSync(join(repo, "memory", "a.md"), 0);
    // An administrator can read every file, so there the check finds the name itself.
    const second = scrub("A rule.\n");
    expect(second.stdout).toContain("memory/a.md");
    expect(second.status).toBe(1);
  });

  it("says which files it did not check", () => {
    writeFileSync(join(repo, "README.md"), "Ask Naman first.\n");
    const run = scrub("A rule.\n");
    expect(run.stdout).toContain("NOT CHECKED: the rest of this folder: README.md\n");
    expect(run.status).toBe(0);
  });

  it("says that customer names were not checked, and passes a clean file", () => {
    const run = scrub("Call GET /users/1/posts.\n");
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("NOT CHECKED: customer names");
  });
});
