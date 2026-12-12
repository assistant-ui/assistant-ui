import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { upsertEnvLine, writeEnvSecret } from "./env";

describe("upsertEnvLine", () => {
  it("preserves assignment-like lines in quoted multiline values", () => {
    const notes = 'NOTES="first line\nMODE=example\nlast line"';

    expect(
      upsertEnvLine(`MODE=old\n${notes}\nMODE=stale\n`, "MODE", "new"),
    ).toBe(`MODE=new\n${notes}\nMODE=new\n`);
  });

  it.each([
    ["single quotes", "NOTES='first line\nMODE=example\nlast line'"],
    ["backticks", "NOTES=`first line\nMODE=example\nlast line`"],
    [
      "trailing comment after closing quote",
      'NOTES="first line\nMODE=example\nlast line" # keep',
    ],
    ["CRLF line endings", 'NOTES="first line\r\nMODE=example\r\nlast line"\r'],
    [
      "leading indentation on unrelated multiline variable",
      '  NOTES="first line\nMODE=example\nlast line"',
    ],
  ])("preserves quoted multiline blocks with %s", (_, notes) => {
    expect(
      upsertEnvLine(`MODE=old\n${notes}\nMODE=stale\n`, "MODE", "new"),
    ).toBe(`MODE=new\n${notes}\nMODE=new\n`);
  });

  it("does not match assignments with leading indentation", () => {
    expect(upsertEnvLine(" MODE=old\nMODE=stale\n", "MODE", "new")).toBe(
      " MODE=old\nMODE=new\n",
    );
  });

  it("handles escaped quotes and escaped backslashes at quote boundaries", () => {
    const escapedQuote =
      'NOTES="first line \\" continued\nMODE=example\nlast line"';
    expect(upsertEnvLine(`MODE=old\n${escapedQuote}\n`, "MODE", "new")).toBe(
      `MODE=new\n${escapedQuote}\n`,
    );

    expect(upsertEnvLine('NOTES="path\\\\"\nMODE=old\n', "MODE", "new")).toBe(
      'NOTES="path\\\\"\nMODE=new\n',
    );
  });

  it("replaces a target key's own quoted multiline value without leaving orphaned lines", () => {
    const notes = 'NOTES="first\nMODE=example\nlast"';
    expect(
      upsertEnvLine(
        `MODE="old first\nMODE=inside\nold last"\n${notes}\nMODE=stale\n`,
        "MODE",
        "new",
      ),
    ).toBe(`MODE=new\n${notes}\nMODE=new\n`);
  });

  it("does not let an unterminated quote corrupt later assignments or multiline values", () => {
    const notes = 'NOTES="first line\nMODE=example\nlast line"';
    expect(
      upsertEnvLine(`BROKEN="unclosed\n${notes}\nMODE=old\n`, "MODE", "new"),
    ).toBe(`BROKEN="unclosed\n${notes}\nMODE=new\n`);
    expect(upsertEnvLine('MODE="unclosed\nOTHER=1\n', "MODE", "new")).toBe(
      "MODE=new\nOTHER=1\n",
    );
  });
});

// Lets a test fail the writes through opened file handles, the way a full disk
// does, or the rename over the env file, the way a file another program holds
// open on Windows does; everything else goes to the real file system.
const { faults } = vi.hoisted(() => ({
  faults: {
    write: false,
    partialWrite: false,
    reopen: false,
    sync: false,
    rename: false,
    // The most bytes one positioned write stores, when set.
    shortWrite: undefined as number | undefined,
  },
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const fail = (code: string, syscall: string) =>
    Object.assign(new Error(`${code}: ${syscall} failed`), { code, syscall });
  const open: typeof actual.open = async (...args) => {
    // A read-only open is the env file read again after the take; failing
    // it the way running out of file descriptors does.
    if (
      faults.reopen &&
      typeof args[1] === "number" &&
      (args[1] & 3) === actual.constants.O_RDONLY
    ) {
      throw fail("EMFILE", "open");
    }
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
        if (faults.shortWrite !== undefined && property === "write") {
          // Stores fewer bytes than asked and reports how many, the way a
          // write interrupted by a signal or a nearly full disk does.
          return async (
            data: Buffer | string,
            offset?: number,
            length?: number,
            position?: number,
          ) => {
            // `write(string, position)` stores the whole string at
            // `position`, the way `write(buffer, 0, its length, position)`
            // does.
            if (typeof data === "string") {
              position = offset;
              data = Buffer.from(data);
              offset = 0;
              length = data.length;
            }
            return target.write(
              data,
              offset,
              Math.min(length ?? data.length, faults.shortWrite!),
              position,
            );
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
    faults.reopen = false;
    faults.sync = false;
    faults.rename = false;
    faults.shortWrite = undefined;
    await rm(dir, { recursive: true, force: true });
  });
  const file = join(dir, ".env.local");
  await writeFile(file, content);
  return { dir, file };
};

describe("writeEnvSecret failures", () => {
  it("keeps the existing file and says the key is lost when nothing can be written", async () => {
    const { dir, file } = await envFile("A=1\nOPENAI_API_KEY=old\nB=2\n");
    const written = writeEnvSecret(file, "OPENAI_API_KEY", async () => {
      faults.write = true;
      return "sk-test";
    });
    await expect(written).rejects.toThrow("ENOSPC");
    await expect(written).rejects.toThrow("has to be deposited again");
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

  it.each([
    ["the new content is written only in part", "partialWrite", "EFBIG"],
    ["the env file cannot be read again", "reopen", "EMFILE"],
  ] as const)(
    "keeps the taken secret's line and names where it is when %s",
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
      await expect(written).rejects.toThrow(
        `${temp} holds the OPENAI_API_KEY line`,
      );
      expect(await readFile(temp, "utf8")).toBe("OPENAI_API_KEY=sk-test\n");
    },
  );

  it("stores the whole key line when a write stores only part of it", async () => {
    const { dir, file } = await envFile("A=1\n");
    faults.partialWrite = true;
    faults.shortWrite = 3;
    const written = writeEnvSecret(
      file,
      "OPENAI_API_KEY",
      async () => "sk-test",
    );
    await expect(written).rejects.toThrow("holds the OPENAI_API_KEY line");
    faults.shortWrite = undefined;
    const temps = (await readdir(dir)).filter((name) => name !== ".env.local");
    expect(temps).toHaveLength(1);
    expect(await readFile(join(dir, temps[0]!), "utf8")).toBe(
      "OPENAI_API_KEY=sk-test\n",
    );
  });

  it("says the key is lost when its line cannot be stored at all", async () => {
    const { dir, file } = await envFile("A=1\n");
    faults.partialWrite = true;
    faults.shortWrite = 0;
    const written = writeEnvSecret(
      file,
      "OPENAI_API_KEY",
      async () => "sk-test",
    );
    await expect(written).rejects.toThrow("has to be deposited again");
    faults.partialWrite = false;
    expect(await readFile(file, "utf8")).toBe("A=1\n");
    expect(await readdir(dir)).toEqual([".env.local"]);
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
