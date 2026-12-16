import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { saveCodeHighlights } from "./code-highlight-store.mts";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function write(dir: string, entry: string, contents: string, mtime?: Date) {
  const file = path.join(dir, entry);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, contents);
  if (mtime) utimesSync(file, mtime, mtime);
}

describe("saveCodeHighlights", () => {
  it("keeps what the build used and drops entries unused for 30 days", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "docs-code-store-"));
    roots.push(root);
    const cache = path.join(root, "cache");
    const store = path.join(root, "store");
    const now = new Date("2026-11-29T12:00:00Z");
    const old = new Date("2026-10-01T12:00:00Z");
    write(cache, "aa/new.json", '{"new":true}');
    write(cache, "bb/reused.json", '{"reused":true}');
    write(store, "bb/reused.json", '{"reused":true}', old);
    write(store, "cc/stale.json", '{"stale":true}', old);
    write(store, "dd/recent.json", '{"recent":true}', new Date("2026-11-20"));

    await saveCodeHighlights(cache, store, now);

    expect(readFileSync(path.join(store, "aa/new.json"), "utf8")).toBe(
      '{"new":true}',
    );
    expect(statSync(path.join(store, "bb/reused.json")).mtimeMs).toBe(
      now.getTime(),
    );
    expect(() => statSync(path.join(store, "cc/stale.json"))).toThrow();
    expect(statSync(path.join(store, "dd/recent.json")).isFile()).toBe(true);
  });

  it("treats a missing cache or store as empty", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "docs-code-store-"));
    roots.push(root);

    await expect(
      saveCodeHighlights(path.join(root, "cache"), path.join(root, "store")),
    ).resolves.toEqual({ used: 0, stored: 0 });
  });
});
