import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  vi.stubGlobal("__AUI_PACKAGE_VERSION__", "1.2.3");
  return {
    cloudAccessToken: vi.fn(),
    loginToCloud: vi.fn(),
    runCloudCommand: vi.fn(),
  };
});

vi.mock("./lib/cloud-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/cloud-auth")>()),
  cloudAccessToken: mocks.cloudAccessToken,
  loginToCloud: mocks.loginToCloud,
}));

vi.mock("./lib/cloud-remote", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lib/cloud-remote")>()),
  runCloudCommand: mocks.runCloudCommand,
}));

import { buildProgram } from "./program";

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
      expect(writeOut.mock.calls).toEqual([["1.2.3\n"]]);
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

  it("gives cloud setup its own --no-open after the directory", async () => {
    const signInStopped = new Error("sign-in stopped");
    mocks.cloudAccessToken.mockRejectedValue(signInStopped);
    const directory = path.join(os.tmpdir(), "aui-program-test-missing");

    await expect(
      buildProgram()
        .exitOverride()
        .parseAsync(["cloud", "setup", directory, "--no-open"], {
          from: "user",
        }),
    ).rejects.toBe(signInStopped);
    expect(mocks.cloudAccessToken).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({ noOpen: true }),
    );
  });
});
