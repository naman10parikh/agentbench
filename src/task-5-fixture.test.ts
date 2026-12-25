import { describe, it, expect } from "vitest";
import ts from "typescript";
import { taskFixtures } from "./workspace.js";

describe("task 5 starting files", () => {
  it("have exactly one failing test, as the prompt says", () => {
    const files = taskFixtures(5);
    const js = ts.transpileModule(files["src/math.ts"], {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const mod: { divide?: (a: number, b: number) => number } = {};
    new Function("exports", js)(mod);

    const cases = [
      ...files["test/math.test.ts"].matchAll(/expect\(divide\((\d+), (\d+)\)\)\.toBe\((\w+)\)/g),
    ];
    expect(cases).toHaveLength(3);
    const failing = cases.filter(
      ([, a, b, want]) => !Object.is(mod.divide!(Number(a), Number(b)), Number(want)),
    );
    expect(failing).toHaveLength(1);
  });
});
