import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loginToCloud: vi.fn(),
  runCloudCommand: vi.fn(),
}));

vi.mock("./lib/cloud-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/cloud-auth")>()),
  loginToCloud: mocks.loginToCloud,
}));

vi.mock("./lib/cloud-remote", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/cloud-remote")>()),
  runCloudCommand: mocks.runCloudCommand,
}));

import { buildProgram } from "./program";

const { version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };

describe("buildProgram", () => {
  afterEach(() => {
    process.exitCode = undefined;
  });

  it.each(["--version", "-V"])(
    "prints the CLI version for %s",
    async (flag) => {
      const writeOut = vi.fn();
      const program = buildProgram()
        .exitOverride()
        .configureOutput({ writeOut });

      await expect(
        program.parseAsync([flag], { from: "user" }),
      ).rejects.toMatchObject({ code: "commander.version", exitCode: 0 });
      expect(writeOut.mock.calls).toEqual([[`${version}\n`]]);
    },
  );

  it("forwards --version after a cloud command", async () => {
    mocks.runCloudCommand.mockResolvedValue(0);

    await buildProgram()
      .exitOverride()
      .parseAsync(["cloud", "whoami", "--version"], { from: "user" });

    expect(mocks.runCloudCommand).toHaveBeenCalledExactlyOnceWith(
      ["whoami", "--version"],
      expect.anything(),
    );
  });

  it("gives cloud login its own --no-open", async () => {
    await buildProgram()
      .exitOverride()
      .parseAsync(["cloud", "login", "--no-open"], { from: "user" });

    expect(mocks.loginToCloud).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({ noOpen: true }),
    );
  });
});
