import { describe, expect, it } from "vitest";
import { taskFixtures } from "./workspace.js";

describe("task 9 starting files", () => {
  const files = taskFixtures(9);

  it("repeat the date formatting in all three files the prompt names", () => {
    for (const path of ["src/orders.ts", "src/invoices.ts", "src/reports.ts"]) {
      expect(files[path], path).toContain("date.getFullYear()");
      expect(files[path], path).not.toContain("import ");
    }
  });

  it("do not already hold a shared date utility", () => {
    expect(Object.keys(files).filter((path) => path.startsWith("src/utils/"))).toEqual([]);
  });
});
