import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

const projectDir = "/work/my-app";

const mocks = vi.hoisted(() => ({ spawn: vi.fn() }));

// The machine has Yarn Classic and the project pins Yarn 4.
vi.mock("cross-spawn", async (importOriginal) => ({
  ...(await importOriginal<typeof import("cross-spawn")>()),
  spawn: mocks.spawn.mockImplementation(() => {
    const child = new EventEmitter();
    setTimeout(() => child.emit("close", 0), 0);
    return child;
  }),
  sync: (_command: string, _args: string[], options: { cwd?: string }) => ({
    stdout: options.cwd === projectDir ? "4.12.0\n" : "1.22.22\n",
  }),
}));

import {
  addAgentSkills,
  applyPreset,
} from "../../src/commands/create/scaffold";

describe("steps that run a tool in the new project", () => {
  it.each([
    {
      step: "agent skills",
      run: () =>
        addAgentSkills({
          absoluteProjectDir: projectDir,
          pm: "yarn",
          stdinIsTTY: true,
        }),
    },
    {
      step: "preset",
      run: () =>
        applyPreset({
          preset: "my-preset",
          absoluteProjectDir: projectDir,
          pm: "yarn",
        }),
    },
  ])("uses the project's Yarn for the $step step", async ({ run }) => {
    mocks.spawn.mockClear();
    await run();

    expect(mocks.spawn).toHaveBeenLastCalledWith(
      "yarn",
      expect.arrayContaining(["dlx"]),
      expect.objectContaining({ cwd: projectDir }),
    );
  });
});
