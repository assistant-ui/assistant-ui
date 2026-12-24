import { act, useState } from "react";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "ink-testing-library";

const BACKSPACE = "\x7f";
const DELETE = "\x1b[3~";
const LEFT = "\x1b[D";

const mockInk6 = () =>
  vi.doMock("ink", async (importOriginal) => {
    const { usePaste: _, ...ink } =
      await importOriginal<typeof import("ink")>();
    const useInput: typeof ink.useInput = (handler, options) =>
      ink.useInput(
        (input, key) =>
          handler(input, {
            ...key,
            backspace: false,
            delete: key.backspace || key.delete,
          }),
        options,
      );
    return { ...ink, useInput };
  });

const press = async (keys: string[]) => {
  const { TextInput } = await import("./TextInput");
  const texts: string[] = [];
  const Controlled = () => {
    const [value, setValue] = useState("abcd");
    return (
      <TextInput
        value={value}
        onChange={(text) => {
          texts.push(text);
          setValue(text);
        }}
      />
    );
  };

  const { stdin } = await act(async () => render(<Controlled />));
  for (const key of keys) await act(async () => stdin.write(key));
  return texts;
};

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

afterEach(() => {
  cleanup();
  vi.doUnmock("ink");
  vi.resetModules();
});

afterAll(() => vi.unstubAllGlobals());

describe("TextInput delete keys", () => {
  it("removes the character on the side each key names", async () => {
    expect(await press([LEFT, LEFT, BACKSPACE, DELETE])).toEqual(["acd", "ad"]);
  });

  it("removes the character before the cursor on Backspace with Ink 6", async () => {
    mockInk6();

    expect(await press([BACKSPACE, LEFT, BACKSPACE])).toEqual(["abc", "ac"]);
  });
});
