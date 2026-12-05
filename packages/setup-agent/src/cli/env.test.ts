import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { writeEnvSecret } from "./env";

// Lets a test fail the writes through opened file handles, the way a full disk
// does, or the rename over the env file, the way a file another program holds
// open on Windows does; everything else goes to the real file system.
const { faults } = vi.hoisted(() => ({
  faults: { write: false, partialWrite: false, sync: false, rename: false },
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const fail = (code: string, syscall: string) =>
    Object.assign(new Error(`${code}: ${syscall} failed`), { code, syscall });
  const open: typeof actual.open = async (...args) => {
    const handle = await actual.open(...args);
    return new Proxy(handle, {
      get(target, property) {
        if (
          faults.write &&
          (property === "write" || property === "writeFile")
        ) {
          return async () => {
            throw fail("ENOSPC", "write");
          };
        }
        if (faults.partialWrite && property === "writeFile") {
          // Writes all but the last byte, the way a file size limit stops a
          // write part way, then fails.
          return async (data: string) => {
            await target.writeFile(data.slice(0, -1));
            throw fail("EFBIG", "write");
          };
        }
        if (faults.sync && property === "sync") {
          return async () => {
            throw fail("EIO", "fsync");
          };
        }
        const value = Reflect.get(target, property, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
  const rename: typeof actual.rename = async (...args) => {
    if (faults.rename) throw fail("EBUSY", "rename");
    return actual.rename(...args);
  };
  return { ...actual, open, rename };
});

const envFile = async (content: string) => {
  const dir = await mkdtemp(join(tmpdir(), "setup-agent-env-"));
  onTestFinished(async () => {
    faults.write = false;
    faults.partialWrite = false;
    faults.sync = false;
    faults.rename = false;
    await rm(dir, { recursive: true, force: true });
  });
  const file = join(dir, ".env.local");
  await writeFile(file, content);
  return { dir, file };
};

describe("writeEnvSecret failures", () => {
  it("keeps the existing file when the new content cannot be written", async () => {
    const { dir, file } = await envFile("A=1\nOPENAI_API_KEY=old\nB=2\n");
    await expect(
      writeEnvSecret(file, "OPENAI_API_KEY", async () => {
        faults.write = true;
        return "sk-test";
      }),
    ).rejects.toThrow("ENOSPC");
    faults.write = false;
    expect(await readFile(file, "utf8")).toBe("A=1\nOPENAI_API_KEY=old\nB=2\n");
    expect(await readdir(dir)).toEqual([".env.local"]);
  });

  it.each([
    ["flushed", "sync", "EIO"],
    ["renamed over the env file", "rename", "EBUSY"],
  ] as const)(
    "keeps the taken secret and names where it is when it cannot be %s",
    async (_, fault, code) => {
      const { dir, file } = await envFile("A=1\n");
      faults[fault] = true;
      const written = writeEnvSecret(
        file,
        "OPENAI_API_KEY",
        async () => "sk-test",
      );
      await expect(written).rejects.toThrow(code);
      faults[fault] = false;
      expect(await readFile(file, "utf8")).toBe("A=1\n");
      const temps = (await readdir(dir)).filter(
        (name) => name !== ".env.local",
      );
      expect(temps).toHaveLength(1);
      const temp = join(dir, temps[0]!);
      await expect(written).rejects.toThrow(temp);
      expect(await readFile(temp, "utf8")).toBe(
        "A=1\nOPENAI_API_KEY=sk-test\n",
      );
    },
  );

  it("keeps a partly written temporary file that holds the taken secret", async () => {
    const { dir, file } = await envFile("A=1\n");
    faults.partialWrite = true;
    const written = writeEnvSecret(
      file,
      "OPENAI_API_KEY",
      async () => "sk-test",
    );
    await expect(written).rejects.toThrow("EFBIG");
    faults.partialWrite = false;
    expect(await readFile(file, "utf8")).toBe("A=1\n");
    const temps = (await readdir(dir)).filter((name) => name !== ".env.local");
    expect(temps).toHaveLength(1);
    const temp = join(dir, temps[0]!);
    await expect(written).rejects.toThrow(
      `${temp} holds part of its new content`,
    );
    expect(await readFile(temp, "utf8")).toBe("A=1\nOPENAI_API_KEY=sk-test");
  });

  it("removes the temporary file when the process exits while the secret is taken", async () => {
    const { dir, file } = await envFile("A=1\n");
    const before = new Set(process.listeners("exit"));
    await expect(
      writeEnvSecret(file, "OPENAI_API_KEY", async () => {
        // What `process.exit` runs before ending the process, without
        // ending the test run.
        for (const listener of process.listeners("exit")) {
          if (!before.has(listener)) listener.call(process, 1);
        }
        expect(await readdir(dir)).toEqual([".env.local"]);
        throw new Error("redeem key rejected");
      }),
    ).rejects.toThrow("redeem key rejected");
    expect(await readFile(file, "utf8")).toBe("A=1\n");
    expect(process.listeners("exit")).toHaveLength(before.size);
  });
});
