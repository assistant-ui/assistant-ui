import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { writeEnvSecret } from "./env";

const { faults } = vi.hoisted(() => ({
  faults: { write: false, rename: false },
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const fail = (code: string, syscall: string) =>
    Object.assign(new Error(`${code}: ${syscall} failed`), { code, syscall });
  const open: typeof actual.open = async (...args) => {
    const handle = await actual.open(...args);
    return new Proxy(handle, {
      get(target, property) {
        if (faults.write && property === "writeFile") {
          return async () => {
            throw fail("ENOSPC", "write");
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

afterEach(() => {
  faults.write = false;
  faults.rename = false;
});

const envFile = async (content: string) => {
  const dir = await mkdtemp(join(tmpdir(), "setup-agent-env-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, ".env.local");
  await writeFile(file, content);
  return { dir, file };
};

describe("writeEnvSecret atomic replacement", () => {
  it("preserves the existing file when writing the new content fails", async () => {
    const { dir, file } = await envFile("A=1\nOPENAI_API_KEY=old\nB=2\n");
    await expect(
      writeEnvSecret(file, "OPENAI_API_KEY", async () => {
        faults.write = true;
        return "sk-new";
      }),
    ).rejects.toThrow(
      "the original file is unchanged, but the secret was taken before any new content was saved",
    );
    expect(await readFile(file, "utf8")).toBe("A=1\nOPENAI_API_KEY=old\nB=2\n");
    expect(await readdir(dir)).toEqual([".env.local"]);
  });

  it("keeps complete new content in the temp file when replacement fails", async () => {
    const { dir, file } = await envFile("A=1\n");
    faults.rename = true;
    await expect(
      writeEnvSecret(file, "OPENAI_API_KEY", async () => "sk-new"),
    ).rejects.toThrow("complete new content is in");
    faults.rename = false;
    expect(await readFile(file, "utf8")).toBe("A=1\n");
    const files = await readdir(dir);
    expect(files).toHaveLength(2);
    const temp = files.find((name) => name !== ".env.local");
    expect(temp).toBeDefined();
    const tempPath = join(dir, temp!);
    expect(await readFile(tempPath, "utf8")).toBe(
      "A=1\nOPENAI_API_KEY=sk-new\n",
    );
    if (process.platform !== "win32") {
      expect((await stat(tempPath)).mode & 0o777).toBe(0o600);
    }
  });
});
