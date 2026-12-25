import { PassThrough } from "node:stream";
import { render, Text } from "ink";
import { expect, it, vi } from "vitest";
import { Pressable } from "./Pressable";

vi.mock("ink", async (importOriginal) => {
  const ink = await importOriginal<typeof import("ink")>();
  return {
    ...ink,
    // Ink 6 and 7 expose stdin.isTTY directly, which is undefined for pipes.
    useStdin: () => ({ ...ink.useStdin(), isRawModeSupported: undefined }),
  };
});

it("renders a Pressable without enabling raw mode on piped stdin", async () => {
  const stdout = new PassThrough();
  let out = "";
  stdout.on("data", (chunk) => {
    out += String(chunk);
  });
  const instance = render(
    <Pressable onPress={vi.fn()}>
      <Text>Copy</Text>
    </Pressable>,
    {
      stdin: new PassThrough(),
      stdout,
      stderr: stdout,
      debug: true,
      patchConsole: false,
      exitOnCtrlC: false,
    },
  );
  try {
    await instance.waitUntilRenderFlush();
    expect(out).toContain("Copy");
    expect(out).not.toContain("Raw mode is not supported");
  } finally {
    instance.unmount();
  }
});
