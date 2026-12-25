import { PassThrough } from "node:stream";
import { stripVTControlCharacters } from "node:util";
import { Box, render, Text } from "ink";
import { expect, it, vi } from "vitest";
import { TextInput } from "./TextInput";

vi.mock("ink", async (importOriginal) => {
  const ink = await importOriginal<typeof import("ink")>();
  return {
    ...ink,
    // Ink 6 and 7 expose stdin.isTTY directly, which is undefined for pipes.
    useStdin: () => ({ ...ink.useStdin(), isRawModeSupported: undefined }),
  };
});

it("shows the cursor without enabling raw mode on piped stdin", async () => {
  const stdout = new PassThrough();
  let output = "";
  stdout.on("data", (chunk) => {
    output += String(chunk);
  });
  const instance = render(
    <Box>
      <TextInput value="draft" onChange={vi.fn()} />
      <Text>!</Text>
    </Box>,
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
    await vi.waitFor(() =>
      expect(stripVTControlCharacters(output)).toContain("draft !"),
    );
    await instance.waitUntilRenderFlush();
    expect(output).not.toContain("Raw mode is not supported");
  } finally {
    instance.unmount();
  }
});
