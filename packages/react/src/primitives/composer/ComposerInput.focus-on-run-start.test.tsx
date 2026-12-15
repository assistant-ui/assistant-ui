// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssistantRuntimeProvider } from "../../context";
import { useLocalRuntime } from "@assistant-ui/core/react";
import { ThreadPrimitiveRoot } from "../thread/ThreadRoot";
import { ComposerPrimitiveInput } from "./ComposerInput";
import { ComposerPrimitiveRoot } from "./ComposerRoot";

const adapter = { async *run() {} };

type Runtime = ReturnType<typeof useLocalRuntime>;

const setup = () => {
  let runtime: Runtime | null = null;
  const App = () => {
    const currentRuntime = useLocalRuntime(adapter);
    runtime = currentRuntime;
    return (
      <AssistantRuntimeProvider runtime={currentRuntime}>
        <input aria-label="Outside thread" />
        <ThreadPrimitiveRoot>
          <button type="button">Inside thread</button>
          <ComposerPrimitiveInput aria-label="Composer" autoFocus />
          <ThreadPrimitiveRoot>
            <button type="button">Nested thread</button>
          </ThreadPrimitiveRoot>
        </ThreadPrimitiveRoot>
      </AssistantRuntimeProvider>
    );
  };

  render(<App />);
  const composer = screen.getByRole("textbox", {
    name: "Composer",
  }) as HTMLTextAreaElement;
  const startRun = async () => {
    await act(async () => {
      await runtime!.thread.append("Programmatic message");
    });
  };
  return { composer, startRun };
};

describe("ComposerPrimitiveInput run-start focus", () => {
  it("focuses the composer when its button is focused without a thread root", async () => {
    let runtime: Runtime | null = null;
    const App = () => {
      const currentRuntime = useLocalRuntime(adapter);
      runtime = currentRuntime;
      return (
        <AssistantRuntimeProvider runtime={currentRuntime}>
          <ComposerPrimitiveRoot>
            <ComposerPrimitiveInput aria-label="Floating composer" autoFocus />
            <button type="button">Send</button>
          </ComposerPrimitiveRoot>
        </AssistantRuntimeProvider>
      );
    };

    render(<App />);
    const composer = screen.getByRole("textbox", {
      name: "Floating composer",
    });
    const send = screen.getByRole("button", { name: "Send" });
    act(() => send.focus());

    await act(async () => {
      await runtime!.thread.append("Programmatic message");
    });

    expect(document.activeElement).toBe(composer);
  });

  it("keeps focus in an input outside the thread", async () => {
    const { startRun } = setup();
    const outside = screen.getByRole("textbox", { name: "Outside thread" });
    act(() => outside.focus());

    await startRun();

    expect(document.activeElement).toBe(outside);
  });

  it("focuses the composer when nothing is focused", async () => {
    const { composer, startRun } = setup();
    act(() => composer.blur());
    expect(document.activeElement).toBe(document.body);

    await startRun();

    expect(document.activeElement).toBe(composer);
  });

  it("focuses the composer when another element in its thread is focused", async () => {
    const { composer, startRun } = setup();
    const inside = screen.getByRole("button", { name: "Inside thread" });
    act(() => inside.focus());

    await startRun();

    expect(document.activeElement).toBe(composer);
  });

  it("keeps focus inside a nested thread root", async () => {
    const { startRun } = setup();
    const nested = screen.getByRole("button", { name: "Nested thread" });
    act(() => nested.focus());

    await startRun();

    expect(document.activeElement).toBe(nested);
  });

  it("preserves the focused composer's selection", async () => {
    const { composer, startRun } = setup();
    fireEvent.change(composer, { target: { value: "hello world" } });
    act(() => {
      composer.focus();
      composer.setSelectionRange(2, 5);
    });

    await startRun();

    expect(document.activeElement).toBe(composer);
    expect(composer.selectionStart).toBe(2);
    expect(composer.selectionEnd).toBe(5);
  });
});

describe("ComposerPrimitiveInput autofocus", () => {
  const App = ({
    showComposer,
    disabled = false,
  }: {
    showComposer: boolean;
    disabled?: boolean;
  }) => {
    const runtime = useLocalRuntime(adapter);
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <input aria-label="Outside thread" />
        <ThreadPrimitiveRoot>
          {showComposer && (
            <ComposerPrimitiveInput
              aria-label="Composer"
              autoFocus
              disabled={disabled}
            />
          )}
        </ThreadPrimitiveRoot>
      </AssistantRuntimeProvider>
    );
  };

  it("keeps an outside input focused when the composer mounts", () => {
    const view = render(<App showComposer={false} />);
    const outside = screen.getByRole("textbox", { name: "Outside thread" });
    act(() => outside.focus());

    view.rerender(<App showComposer />);

    expect(document.activeElement).toBe(outside);
  });

  it("keeps an outside input focused when the composer is re-enabled", () => {
    const view = render(<App showComposer disabled />);
    const outside = screen.getByRole("textbox", { name: "Outside thread" });
    act(() => outside.focus());

    view.rerender(<App showComposer disabled={false} />);

    expect(document.activeElement).toBe(outside);
    expect(
      (screen.getByRole("textbox", { name: "Composer" }) as HTMLTextAreaElement)
        .disabled,
    ).toBe(false);
  });

  it("autofocuses the composer when focus is on the document body", () => {
    const view = render(<App showComposer={false} />);
    expect(document.activeElement).toBe(document.body);

    view.rerender(<App showComposer />);

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Composer" }),
    );
  });
});
