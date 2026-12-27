// @vitest-environment node
/// <reference types="node" />
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bridgeImportRule,
  forbiddenBridgeImports,
} from "../../../../scripts/lib/runtime-imports";

describe("@assistant-ui/svelte dist graph", () => {
  it("contains no react, react-shim, or compiler-runtime references", () => {
    const entry = resolve(__dirname, "../../dist/index.js");
    expect(forbiddenBridgeImports(entry), bridgeImportRule).toEqual([]);
  });
});
