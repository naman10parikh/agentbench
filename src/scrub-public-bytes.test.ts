import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRUB = fileURLToPath(new URL("../scripts/harness-forge/scrub-public.sh", import.meta.url));

describe("scrub-public.sh on a file that is not clean UTF-8", () => {
  let repo = "";

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), "scrub-public-bytes-"));
    mkdirSync(join(repo, "memory"));
  });

  afterEach(() => rmSync(repo, { recursive: true, force: true }));

  // In latin1 each character is one byte, so "\xe9" is a byte that no UTF-8 text holds on its own.
  const put = (name: string, text: string) => writeFileSync(join(repo, "memory", name), text, "latin1");
  const read = (name: string) => readFileSync(join(repo, "memory", name), "latin1");
  const scrub = () => spawnSync("bash", [SCRUB, repo], { cwd: repo, encoding: "utf8" });

  it("cleans a note with a Latin-1 letter, and the notes after it", () => {
    put("a.md", "caf\xe9 with Naman\n");
    put("b.md", "tea with Naman\n");
    expect(scrub().status).toBe(0);
    expect(read("a.md")).toBe("caf\xe9 with the user\n");
    expect(read("b.md")).toBe("tea with the user\n");
  });

  it.each(["Ask Naman first.", "NAMAN", "请问naman吗", "A chairman rule.", ["", "Users", "sam"].join("/"), "energy-taupe.vercel.app"])(
    "names a UTF-16 file that holds %s",
    (text) => {
      const little = Buffer.from(text, "utf16le");
      for (const bytes of [little, Buffer.from(little).swap16()]) {
        writeFileSync(join(repo, "memory", "a.txt"), bytes);
        const run = scrub();
        expect(run.stdout).toContain("memory/a.txt");
        expect(run.status).toBe(1);
      }
    },
  );

  it("passes a UTF-16 file that holds nothing private", () => {
    writeFileSync(join(repo, "memory", "a.md"), Buffer.from("A name, a man and a chair.\n", "utf16le"));
    expect(scrub().status).toBe(0);
  });

  it("names a file that holds a private word and a NUL byte", () => {
    put("a.md", "\0 NAMAN\n");
    const run = scrub();
    expect(run.stdout).toContain("memory/a.md");
    expect(run.status).toBe(1);
  });
});
