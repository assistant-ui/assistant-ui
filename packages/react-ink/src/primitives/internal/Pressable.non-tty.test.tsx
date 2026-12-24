import { PassThrough } from "node:stream";
import { render, Text } from "ink";
import { expect, it, vi } from "vitest";
import { Pressable } from "./Pressable";

it("renders a Pressable when stdin does not support raw mode", async () => {
  const stdin = new PassThrough() as unknown as NodeJS.ReadStream;
  const stdout = new PassThrough() as unknown as NodeJS.WriteStream;
  let out = "";
  stdout.on("data", (chunk) => {
    out += String(chunk);
  });
  const errors: unknown[] = [];
  const instance = render(
    <Pressable onPress={vi.fn()}>
      <Text>Copy</Text>
    </Pressable>,
    {
      stdin,
      stdout,
      stderr: stdout,
      debug: true,
      patchConsole: false,
      exitOnCtrlC: false,
    },
  );
  instance.waitUntilExit().catch((error: unknown) => errors.push(error));
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));

  expect(errors).toEqual([]);
  expect(out).toContain("Copy");
  instance.unmount();
});
