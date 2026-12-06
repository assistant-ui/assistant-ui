// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushTapSync } from "@assistant-ui/tap";
import { useAuiState } from "@assistant-ui/store";
import { AssistantRuntimeImpl } from "../../runtime/api/assistant-runtime";
import { ExternalStoreRuntimeCore } from "../../runtimes/external-store/external-store-runtime-core";
import { AssistantRuntimeProvider } from "../AssistantRuntimeProvider";
import { MessageByIdProvider } from "./MessageByIdProvider";

type TestMessage = {
  id: string;
  role: "user";
  content: string;
};

const createTestRuntime = () => {
  let messages: TestMessage[] = [
    { id: "a", role: "user" as const, content: "first" },
    { id: "b", role: "user" as const, content: "second" },
  ];
  const makeAdapter = () => ({
    messages,
    convertMessage: (message: TestMessage) => message,
    onNew: async () => {},
    onEdit: async () => {},
  });
  const core = new ExternalStoreRuntimeCore(makeAdapter());
  return {
    runtime: new AssistantRuntimeImpl(core),
    removeFirst: () => {
      messages = messages.slice(1);
      core.setAdapter(makeAdapter());
    },
  };
};

afterEach(() => {
  cleanup();
  // The cases below spy on console.error; leaving a spy installed would silence
  // the reporter for every later case in this file.
  vi.restoreAllMocks();
});

const MessageId = () => {
  const id = useAuiState((s) => s.message.id);
  return <output data-testid="message-id">{id}</output>;
};

const mount = (runtime: AssistantRuntimeImpl, id: string) => {
  const tree = (nextId: string) => (
    <AssistantRuntimeProvider runtime={runtime}>
      <MessageByIdProvider id={nextId}>
        <MessageId />
      </MessageByIdProvider>
    </AssistantRuntimeProvider>
  );
  const result = render(tree(id));
  return {
    ...result,
    rerenderId: (nextId: string) => result.rerender(tree(nextId)),
  };
};

describe("MessageByIdProvider", () => {
  it("scopes the message and its edit composer", () => {
    const { runtime } = createTestRuntime();
    const { getByTestId } = mount(runtime, "a");
    expect(getByTestId("message-id").textContent).toBe("a");
  });

  it("serves the last valid message across a shrink, then reports once", async () => {
    const { runtime, removeFirst } = createTestRuntime();
    const { getByTestId } = mount(runtime, "a");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const staleReports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("MessageByIdProvider: id"),
      );

    act(() => {
      flushTapSync(removeFirst);
    });

    // still mounted on the dropped id: the cache serves it for this window
    expect(getByTestId("message-id").textContent).toBe("a");
    expect(staleReports()).toHaveLength(0);

    // once the render flush settles and the id is still gone, report
    await act(async () => {});
    expect(staleReports()).toHaveLength(1);
  });

  it("does not report an id it moved away from", async () => {
    const { runtime, removeFirst } = createTestRuntime();
    const { getByTestId, rerenderId } = mount(runtime, "a");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const staleReports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("MessageByIdProvider: id"),
      );

    act(() => {
      flushTapSync(removeFirst);
      rerenderId("b");
    });

    expect(getByTestId("message-id").textContent).toBe("b");
    await act(async () => {});
    expect(staleReports()).toHaveLength(0);
  });

  it("throws immediately for an id that never existed", () => {
    const { runtime } = createTestRuntime();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => mount(runtime, "missing")).toThrow();
  });
});
