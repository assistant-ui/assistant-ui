// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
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

const flushExpiry = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

afterEach(() => {
  cleanup();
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

    expect(getByTestId("message-id").textContent).toBe("a");
    expect(staleReports()).toHaveLength(0);

    await act(flushExpiry);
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
    await act(flushExpiry);
    expect(staleReports()).toHaveLength(0);
  });

  it("does not throw or report stale when a parent list unmounts a removed row outside act", async () => {
    const { runtime, removeFirst } = createTestRuntime();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const staleReports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("MessageByIdProvider: id"),
      );

    const MessageList = () => {
      const messages = useAuiState((s) => s.thread.messages);
      return (
        <>
          {messages.map((m) => (
            <MessageByIdProvider key={m.id} id={m.id}>
              <MessageId />
            </MessageByIdProvider>
          ))}
        </>
      );
    };

    const { getAllByTestId } = render(
      <AssistantRuntimeProvider runtime={runtime}>
        <MessageList />
      </AssistantRuntimeProvider>,
    );

    expect(getAllByTestId("message-id").map((el) => el.textContent)).toEqual([
      "a",
      "b",
    ]);

    expect(() => flushTapSync(removeFirst)).not.toThrow();

    await waitFor(() =>
      expect(getAllByTestId("message-id").map((el) => el.textContent)).toEqual([
        "b",
      ]),
    );
    await flushExpiry();
    expect(staleReports()).toHaveLength(0);
  });

  it("throws immediately for an id that never existed", () => {
    const { runtime } = createTestRuntime();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => mount(runtime, "missing")).toThrow();
  });
});
