import { describe, it, expect } from "vitest";
import { join } from "node:path";
import ts from "typescript";
import { cleanupWorkspace, createTaskWorkspace } from "./workspace.js";
import type { TaskDefinition } from "./types.js";

describe("task 1 starting files", () => {
  it("do not compile, as the prompt says", () => {
    const dir = createTaskWorkspace({ id: 1 } as TaskDefinition);
    try {
      const file = join(dir, "src/utils.ts");
      const program = ts.createProgram([file], {
        strict: true,
        noEmit: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        types: [],
      });
      const errors = program.getSemanticDiagnostics(program.getSourceFile(file));
      expect(errors.length).toBeGreaterThan(0);
    } finally {
      cleanupWorkspace(dir);
    }
  }, 20_000);
});
