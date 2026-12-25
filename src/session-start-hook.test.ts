import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const HOOK = fileURLToPath(new URL("../.claude/hooks/session-start-context.sh", import.meta.url));

// The hook runs on a small stand-in project, so its output holds only its own text and the lines written here.
describe("session-start-context.sh", () => {
  let project = "";
  let output = "";
  let status: number | null = null;

  beforeAll(() => {
    project = mkdtempSync(join(tmpdir(), "session-start-"));
    mkdirSync(join(project, "memory", "daily"), { recursive: true });
    writeFileSync(join(project, "CONTEXT.md"), "state-line\n");
    writeFileSync(join(project, "memory", "MEMORY.md"), "memory-line\n");
    writeFileSync(join(project, "memory", "LEARNINGS.md"), "learning-line\n".repeat(501));
    writeFileSync(join(project, "memory", "daily", "README.md"), "about this folder\n");
    writeFileSync(join(project, ".mcp.json"), '{"mcpServers":{"agentbench":{"command":"npx"}}}\n');
    const run = spawnSync("bash", [HOOK], {
      env: { ...process.env, CLAUDE_PROJECT_DIR: project },
      encoding: "utf8",
    });
    status = run.status;
    output = run.stdout;
  }, 30_000);

  afterAll(() => rmSync(project, { recursive: true, force: true }));

  it("prints the state, the memory and the learnings of the project", () => {
    expect(status).toBe(0);
    expect(output).toContain("state-line");
    expect(output).toContain("memory-line");
    expect(output).toContain("learning-line");
    expect(output).toContain("LEARNINGS.md is 501 lines");
    expect(output).toContain("MCP servers configured: 1");
  });

  it("names no command, file or package that this repository does not have", () => {
    expect(output).not.toMatch(/\/(memory|mcp-setup|research|integrate-resources)\b/);
    expect(output).not.toContain("VISION.md");
    expect(output).not.toContain("SWARM-ARCHITECTURE.md");
    expect(output).not.toContain("TypeScript:");
    expect(output).not.toContain("session was README");
  });

  it("does not tell the agent it has full autonomy", () => {
    expect(output).not.toContain("full autonomy");
  });
});
