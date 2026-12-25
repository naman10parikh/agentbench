import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { TaskDefinition } from "./types.js";

// Stand-ins for the E2B SDK and the run log: no sandbox is booted and nothing is written.
const h = vi.hoisted(() => {
  class CommandExitError extends Error {
    exitCode = 1;
    stdout = "checked";
    stderr = "type error";
  }
  return { CommandExitError, run: vi.fn(), kill: vi.fn(), logRun: vi.fn() };
});

vi.mock("@e2b/sdk", () => ({
  CommandExitError: h.CommandExitError,
  Sandbox: {
    create: async () => ({
      sandboxId: "sbx-test",
      files: { write: async () => undefined },
      commands: { run: h.run },
      kill: h.kill,
    }),
  },
}));
vi.mock("./observability.js", () => ({ logRun: h.logRun }));
vi.mock("../tasks/index.js", () => ({ loadTasks: () => [] }));

import { runTaskInSandbox } from "./sandbox.js";

const task = { id: 1, name: "test-task" } as TaskDefinition;

describe("runTaskInSandbox when the check fails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("E2B_API_KEY", "placeholder");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the failed result, logs it and kills the sandbox", async () => {
    h.run.mockRejectedValue(new h.CommandExitError("exit status 1"));
    const result = await runTaskInSandbox(task, "exit 1");
    expect(result).toMatchObject({
      passed: false,
      exitCode: 1,
      stdout: "checked",
      stderr: "type error",
    });
    expect(h.logRun).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "sandbox", completed: false }),
    );
    expect(h.kill).toHaveBeenCalledTimes(1);
  });

  it("still throws any other SDK error", async () => {
    h.run.mockRejectedValue(new Error("connection lost"));
    await expect(runTaskInSandbox(task, "exit 1")).rejects.toThrow("connection lost");
    expect(h.kill).toHaveBeenCalledTimes(1);
  });
});
