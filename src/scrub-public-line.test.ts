import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));
// An invented home folder, joined here so that no home path is written in this file.
const HOME = ["", "Users", "sam"].join("/");

describe("scrub-public.sh on a home path with no slash behind it", () => {
  let repo = "";

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "scrub-public-line-"));
    mkdirSync(join(repo, ".claude"), { recursive: true });
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  const scrub = (name: string, text: string) => {
    const file = join(repo, ".claude", name);
    writeFileSync(file, text);
    const run = spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });
    expect(run.status).toBe(0);
    return readFileSync(file, "utf8");
  };

  it("keeps the rest of the line", () => {
    expect(scrub("notes.md", `Run cd ${HOME} && npm test before you push.\n`)).toBe(
      "Run cd $HOME && npm test before you push.\n",
    );
  });

  it("keeps a JSON file valid", () => {
    expect(JSON.parse(scrub("settings.json", JSON.stringify({ cwd: HOME, dir: "a/b" })))).toEqual({
      cwd: "$HOME",
      dir: "a/b",
    });
  });

  it("keeps a JSON file valid when the path is inside escaped quotes", () => {
    const text = JSON.stringify({ command: `cd "${HOME}" && npm test` });
    expect(JSON.parse(scrub("settings.json", text))).toEqual({ command: 'cd "$HOME" && npm test' });
  });

  it("still replaces a longer home path", () => {
    expect(scrub("notes.md", `See ${HOME}/energy/docs and ${HOME}/notes.\n`)).toBe(
      "See $PROJECT_ROOT/docs and $HOME/notes.\n",
    );
  });

  it("names a file that holds the path and that it does not rewrite", () => {
    writeFileSync(join(repo, ".claude", "guard.cjs"), `const home = "${HOME}";\n`);
    const run = spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });
    expect(run.stdout).toContain(".claude/guard.cjs");
    expect(run.status).toBe(1);
  });
});
