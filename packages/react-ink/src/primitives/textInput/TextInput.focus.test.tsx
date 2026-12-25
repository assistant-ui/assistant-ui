import { stripVTControlCharacters } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { cleanup, render } from "ink-testing-library";
import { Box, Text, useFocusManager, useInput } from "ink";
import { ComposerTextInput, TextInput } from "./TextInput";

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
};

afterEach(cleanup);

const pressOnCursorFrame = async (
  { stdin, stdout, lastFrame }: ReturnType<typeof render>,
  focus: () => void,
  key: string,
) => {
  await vi.waitFor(() => expect(lastFrame()).toBe("draft!"));
  const write = stdout.write;
  stdout.write = (frame) => {
    write(frame);
    if (stripVTControlCharacters(frame) === "draft !") {
      stdout.write = write;
      stdin.write(key);
    }
  };
  try {
    focus();
    await vi.waitFor(() => expect(stdout.write).toBe(write));
  } finally {
    stdout.write = write;
  }
};

it("keeps the first character typed as the cursor appears", async () => {
  const change = vi.fn();
  const App = () => {
    const [value, setValue] = useState("draft");
    return (
      <Box>
        <TextInput
          autoFocus={false}
          value={value}
          onChange={(nextValue) => {
            change(nextValue);
            setValue(nextValue);
          }}
        />
        <Text>!</Text>
      </Box>
    );
  };
  const app = render(<App />);
  await pressOnCursorFrame(app, () => app.stdin.write("\t"), "x");
  app.stdin.write("y");
  await vi.waitFor(() =>
    expect(change.mock.calls).toEqual([["draftx"], ["draftxy"]]),
  );
});

it("uses the current submit callback on the frame that enables the composer", async () => {
  const before = vi.fn();
  const after = vi.fn();
  const composer = (disabled: boolean) => (
    <Box>
      <ComposerTextInput
        value="draft"
        isDisabled={disabled}
        onChange={vi.fn()}
        onSubmit={disabled ? before : after}
        submitOnEnter
      />
      <Text>!</Text>
    </Box>
  );
  const app = render(composer(true));
  await pressOnCursorFrame(app, () => app.rerender(composer(false)), "\r");
  expect(before).not.toHaveBeenCalled();
  expect(after).toHaveBeenCalledExactlyOnceWith("draft");
});

it("does not submit on the Enter that moves focus to the input", async () => {
  const onSubmit = vi.fn();
  const FocusShortcut = () => {
    const { focusNext } = useFocusManager();
    useInput((_, key) => {
      if (key.return) focusNext();
    });
    return null;
  };
  const { stdin, lastFrame } = render(
    <Box>
      <FocusShortcut />
      <TextInput
        autoFocus={false}
        value="draft"
        onChange={vi.fn()}
        onSubmit={onSubmit}
        submitOnEnter
      />
      <Text>!</Text>
    </Box>,
  );
  await vi.waitFor(() => expect(lastFrame()).toBe("draft!"));
  stdin.write("\r");
  await vi.waitFor(() =>
    expect(stripVTControlCharacters(lastFrame() ?? "")).toBe("draft !"),
  );
  expect(onSubmit).not.toHaveBeenCalled();
  stdin.write("\r");
  await vi.waitFor(() =>
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith("draft"),
  );
});

describe("composer input focus", () => {
  it.each([false, true])(
    "accepts input after enabling an initially disabled=%s composer",
    async (initiallyDisabled) => {
      const onChange = vi.fn();
      const onSubmit = vi.fn();
      const input = (isDisabled: boolean) => (
        <ComposerTextInput
          value="hello"
          onChange={onChange}
          onSubmit={onSubmit}
          submitOnEnter
          isDisabled={isDisabled}
        />
      );
      const instance = render(input(initiallyDisabled));
      await settle();
      const rawMode = vi.spyOn(instance.stdin, "setRawMode");

      instance.rerender(input(true));
      await settle();
      instance.stdin.write("!");
      instance.stdin.write("\r");
      await settle();

      expect(onChange).not.toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();

      instance.rerender(input(false));
      await settle();
      instance.stdin.write("!");
      await settle();
      instance.stdin.write("\r");
      await settle();

      expect(onChange).toHaveBeenCalledWith("hello!");
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(rawMode).not.toHaveBeenCalledWith(false);
    },
  );

  it("keeps focus on another input when the composer is enabled", async () => {
    const onComposerChange = vi.fn();
    const onOtherChange = vi.fn();
    const inputs = (isDisabled: boolean) => (
      <>
        <ComposerTextInput
          value="composer"
          onChange={onComposerChange}
          isDisabled={isDisabled}
        />
        <TextInput value="other" onChange={onOtherChange} autoFocus={false} />
      </>
    );
    const instance = render(inputs(false));
    await settle();
    instance.stdin.write("\t");
    await settle();
    instance.rerender(inputs(true));
    await settle();
    instance.rerender(inputs(false));
    await settle();
    instance.stdin.write("!");
    await settle();

    expect(onOtherChange).toHaveBeenCalledWith("other!");
    expect(onComposerChange).not.toHaveBeenCalled();
  });
});
