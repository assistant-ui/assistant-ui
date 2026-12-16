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
  it("runs js and mts scripts concurrently in cwd and resolves when all succeed", async () => {
    const dir = createFixtureDir();
    const scriptA = path.join(dir, "a.mjs");
    const scriptB = path.join(dir, "b.mts");

    // Mutual file barrier: sequential execution deadlocks and times out.
    const barrierScript = (
      selfFile: string,
      peerFile: string,
      output: string,
      typed: boolean,
    ) => `
      import { existsSync, writeFileSync } from "node:fs";
      writeFileSync(${JSON.stringify(selfFile)}, "ready");
      const deadline = Date.now() + 5000;
      while (!existsSync(${JSON.stringify(peerFile)})) {
        if (Date.now() > deadline) throw new Error("peer never started concurrently");
        await new Promise((r) => setTimeout(r, 10));
      }
      ${typed ? `const msg: string = ${JSON.stringify(output)};` : `const msg = ${JSON.stringify(output)};`}
      writeFileSync(${JSON.stringify(`${selfFile}.out`)}, msg);
    `;

    writeFileSync(scriptA, barrierScript("a.ready", "b.ready", "ok-a", false));
    writeFileSync(scriptB, barrierScript("b.ready", "a.ready", "ok-b", true));

    await runParallel([scriptA, scriptB], { cwd: dir });

    expect(readFileSync(path.join(dir, "a.ready.out"), "utf8")).toBe("ok-a");
    expect(readFileSync(path.join(dir, "b.ready.out"), "utf8")).toBe("ok-b");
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
