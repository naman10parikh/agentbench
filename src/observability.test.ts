import { expect, it } from "vitest";
import { estimateCostUsd } from "./observability.js";

it.each(["a-model-with-no-price", "constructor", "toString", "__proto__"])(
  "prices %s, a model that is not in the table, at 3 and 15 dollars per million tokens",
  (model) => {
    expect(estimateCostUsd(model, 1_000_000, 1_000_000)).toBe(18);
  },
);
