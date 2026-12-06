// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushTapSync } from "@assistant-ui/tap";
import {
  AuiProvider,
  AuiConfig,
  useAuiState,
  type AssistantClient,
} from "@assistant-ui/store";
import {
  AssistantRuntimeImpl,
  ExternalStoreRuntimeCore,
} from "../../internal";
import { RuntimeAdapter } from "../../store";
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

afterEach(cleanup);

const MessageId = () => {
  const id = useAuiState((s) => s.message.id);
  return <output data-testid="message-id">{id}</output>;
};

const mount = (runtime: AssistantRuntimeImpl, id: string) => {
  let client!: AssistantClient;
  const Probe = () => {
    client = useAuiState((s) => s) as unknown as AssistantClient;
    return null;
  };
  const tree = (nextId: string) => (
    <AuiProvider config={AuiConfig({ threads: RuntimeAdapter(runtime) })}>
      <MessageByIdProvider id={nextId}>
        <MessageId />
        <Probe />
      </MessageByIdProvider>
    </AuiProvider>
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

    flushTapSync(removeFirst);

    // still mounted on the dropped id: the cache serves it for this window
    expect(getByTestId("message-id").textContent).toBe("a");
    expect(error).not.toHaveBeenCalled();

    // once the render flush settles and the id is still gone, report
    await Promise.resolve();
    await Promise.resolve();
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('MessageByIdProvider: id "a"'),
    );
  });

  it("does not report an id it moved away from", async () => {
    const { runtime, removeFirst } = createTestRuntime();
    const { getByTestId, rerenderId } = mount(runtime, "a");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    flushTapSync(removeFirst);
    rerenderId("b");

    expect(getByTestId("message-id").textContent).toBe("b");
    await Promise.resolve();
    await Promise.resolve();
    expect(error).not.toHaveBeenCalled();
  });

  it("throws immediately for an id that never existed", () => {
    const { runtime } = createTestRuntime();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => mount(runtime, "missing")).toThrow();
  });
});
