import type { Statewire } from "statewire";
import { describe, expectTypeOf, it } from "vitest";
import type { StatepatchOp } from "./types.ts";

type DocumentOp = Exclude<StatepatchOp, { op: "mount" }>;

describe("StatepatchOp", () => {
  it("is statewire's document operation, plus mount", () => {
    expectTypeOf<DocumentOp>().toEqualTypeOf<Statewire.Op>();
    expectTypeOf<Statewire.Op>().toExtend<StatepatchOp>();
  });
});
