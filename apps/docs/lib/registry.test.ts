import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLibraryItemUpdatedAt } from "./registry";

vi.mock("@farm.js/core/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/cache")>()),
  unstable_cache: (read: unknown) => read,
}));

const mocks = vi.hoisted(() => ({ getPages: () => [] }));
vi.mock("./source", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./source")>()),
  source: { getPages: mocks.getPages },
}));

describe("getLibraryItemUpdatedAt in production", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "registry-"));
    await mkdir(path.join(root, "generated/.repo-source"), { recursive: true });
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(process, "cwd").mockReturnValue(root);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await rm(root, { recursive: true, force: true });
  });

  const writeFileTimes = (times: Record<string, string>) =>
    writeFile(
      path.join(root, "generated/repo-file-times.json"),
      JSON.stringify(times),
    );

  it("dates an item from the index shipped beside the snapshot", async () => {
    await writeFileTimes({
      "packages/ui/src/hooks/use-copy-to-clipboard.ts":
        "2026-02-03T04:05:06+00:00",
    });

    expect(await getLibraryItemUpdatedAt("use-copy-to-clipboard")).toBe(
      "2026-02-03T04:05:06+00:00",
    );
  });

  it("still serves an item without a date when its index is missing", async () => {
    expect(await getLibraryItemUpdatedAt("use-copy-to-clipboard")).toBeNull();
  });

  it("reports a malformed date index", async () => {
    await writeFile(path.join(root, "generated/repo-file-times.json"), "{");
    await expect(
      getLibraryItemUpdatedAt("use-copy-to-clipboard"),
    ).rejects.toThrow(SyntaxError);
  });

  it("gives no date when the index was generated without history", async () => {
    await writeFileTimes({});

    expect(await getLibraryItemUpdatedAt("use-copy-to-clipboard")).toBeNull();
  });
});
