import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runParallel } from "./run-parallel.mjs";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function createFixtureDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "run-parallel-"));
  tempDirs.push(dir);
  return dir;
}

describe("runParallel", () => {
  it("runs js and mts scripts concurrently and resolves when all succeed", async () => {
    const dir = createFixtureDir();
    const outA = path.join(dir, "a.txt");
    const outB = path.join(dir, "b.txt");
    const scriptA = path.join(dir, "a.mjs");
    const scriptB = path.join(dir, "b.mts");

    writeFileSync(
      scriptA,
      `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(outA)}, "ok-a");`,
    );
    writeFileSync(
      scriptB,
      `import { writeFileSync } from "node:fs"; const msg: string = "ok-b"; writeFileSync(${JSON.stringify(outB)}, msg);`,
    );

    await runParallel([scriptA, scriptB], { cwd: dir });

    expect(readFileSync(outA, "utf8")).toBe("ok-a");
    expect(readFileSync(outB, "utf8")).toBe("ok-b");
  });

  it("rejects with the failing script when any child exits non-zero", async () => {
    const dir = createFixtureDir();
    const ok = path.join(dir, "ok.mjs");
    const fail = path.join(dir, "fail.mjs");

    writeFileSync(ok, "process.exit(0);");
    writeFileSync(fail, "process.exit(2);");

    await expect(runParallel([ok, fail], { cwd: dir })).rejects.toThrow(
      `${fail} failed with exit code 2`,
    );
  });
});
