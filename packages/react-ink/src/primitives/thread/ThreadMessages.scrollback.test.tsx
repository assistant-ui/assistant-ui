import {
  act,
  createContext,
  type FC,
  type ReactNode,
  use,
  useLayoutEffect,
} from "react";
import { Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreadMessageLike } from "@assistant-ui/core";
import { useExternalStoreRuntime } from "@assistant-ui/core/react";

const hoisted = vi.hoisted(() => ({ printed: [] as string[] }));

const PrintingContext = createContext(false);

// Ink's <Static> renders an item only when it prints it, so marking the rows
// it renders records what reaches terminal scrollback; its cursor stays real.
vi.mock("ink", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ink")>();
  const Static = <T,>({
    children,
    ...props
  }: {
    items: T[];
    children: (item: T, index: number) => ReactNode;
  }) => (
    <actual.Static {...props}>
      {(item: T, index: number) => (
        <PrintingContext key={index} value>
          {children(item, index)}
        </PrintingContext>
      )}
    </actual.Static>
  );
  return { ...actual, Static };
});

import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  useAuiState,
} from "../../index";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const Message: FC = () => {
  const id = useAuiState((s) => s.message.id);
  const printing = use(PrintingContext);
  useLayoutEffect(() => {
    if (printing) hoisted.printed.push(id);
  }, [printing, id]);
  return <Text>{id}</Text>;
};

const Thread: FC<{
  ids: readonly string[];
  windowOverscan?: number | undefined;
}> = ({ ids, windowOverscan }) => {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages: ids.map((id, index) => ({
      id,
      role: index % 2 === 0 ? "user" : "assistant",
      content: id,
    })),
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Messages
        windowSize={2}
        windowOverscan={windowOverscan}
        components={{ Message }}
      />
    </AssistantRuntimeProvider>
  );
};

const ids = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => `${prefix}${from + i}`);

// ink-testing-library renders in Ink's debug mode, where a frame is the
// <Static> output since that <Static> mounted followed by the live region.
const renderThread = async (
  initial: readonly string[],
  windowOverscan?: number,
) => {
  const instance = await act(async () =>
    render(<Thread ids={initial} windowOverscan={windowOverscan} />),
  );
  return {
    lines: () =>
      (instance.lastFrame() ?? "").split("\n").filter((line) => line !== ""),
    update: (next: readonly string[]) =>
      act(async () =>
        instance.rerender(
          <Thread ids={next} windowOverscan={windowOverscan} />,
        ),
      ),
  };
};

beforeEach(() => {
  hoisted.printed = [];
});

afterEach(async () => {
  await act(async () => cleanup());
});

describe("ThreadPrimitive.Messages terminal scrollback", () => {
  it("prints no message twice when an edit shrinks the thread inside the window and a reply grows it", async () => {
    const thread = await renderThread(ids("a", 0, 10));
    expect(hoisted.printed).toEqual(ids("a", 0, 4));
    expect(thread.lines()).toEqual(ids("a", 0, 10));

    await thread.update([...ids("a", 0, 4), "b4", "b5"]);
    expect(thread.lines()).toEqual([...ids("a", 0, 4), "b4", "b5"]);

    await thread.update([...ids("a", 0, 4), "b4", "b5", "b6"]);
    expect(hoisted.printed).toEqual(ids("a", 0, 4));
    expect(thread.lines()).toEqual([...ids("a", 0, 4), "b4", "b5", "b6"]);
  });

  it("renders a replaced message below the printed history and prints it once when it graduates", async () => {
    const thread = await renderThread(ids("a", 0, 10), 0);
    expect(hoisted.printed).toEqual(ids("a", 0, 8));

    await thread.update([...ids("a", 0, 7), "c7"]);
    expect(thread.lines()).toEqual([...ids("a", 0, 8), "c7"]);

    await thread.update([...ids("a", 0, 7), "c7", "c8", "c9"]);
    expect(hoisted.printed).toEqual([...ids("a", 0, 8), "c7"]);
    expect(thread.lines()).toEqual([...ids("a", 0, 8), "c7", "c8", "c9"]);
  });
});
