import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getAppOSExamples } from "../lib/examples";
import { buildHashes, builtFrom } from "./appos-example-hashes.mts";

const repo = resolve(import.meta.dirname, "../../..");
const built = { src: "/appos/app.0123456789ab.wbn", hash: "aaaa" };
const files = ["app.0123456789ab.wbn"];

it("keeps a bundle built from the same hash", () => {
  expect(builtFrom(built, "aaaa", files)).toBe("app.0123456789ab.wbn");
});

it.each([
  ["the hash differs", built, "bbbb", files],
  ["the bundle is gone", built, "aaaa", []],
  ["it was never built", undefined, "aaaa", files],
  [
    "the manifest predates hashes",
    { src: built.src } as typeof built,
    "aaaa",
    files,
  ],
])("rebuilds when %s", (_, previous, hash, existing) => {
  expect(builtFrom(previous, hash, existing)).toBeUndefined();
});

it("reads Turbo's build hash of each appOS example", async () => {
  const names = getAppOSExamples();
  const hashes = await buildHashes(repo, names);
  expect(Object.keys(hashes)).toEqual(names);
  for (const name of names)
    expect(hashes[name], name).toMatch(/^[0-9a-f]{16}$/);
});
