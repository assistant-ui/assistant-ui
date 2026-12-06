// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushTapSync } from "@assistant-ui/tap";
import { useAuiState } from "@assistant-ui/store";
import { AssistantRuntimeImpl } from "../../runtime/api/assistant-runtime";
import { ExternalStoreRuntimeCore } from "../../runtimes/external-store/external-store-runtime-core";
import { AssistantRuntimeProvider } from "../AssistantRuntimeProvider";
import { MessageByIdProvider } from "./MessageByIdProvider";
import { MessageByIndexProvider } from "./MessageByIndexProvider";
import {
  ComposerAttachmentByIndexProvider,
  MessageAttachmentByIndexProvider,
} from "./AttachmentByIndexProvider";

type TestAttachment = {
  id: string;
  type: "image";
  name: string;
  status: { type: "complete" };
  content: never[];
};

type TestMessage = {
  id: string;
  role: "user";
  content: string;
  attachments?: readonly TestAttachment[];
};

const attachment = (id: string, name: string): TestAttachment => ({
  id,
  type: "image",
  name,
  status: { type: "complete" },
  content: [],
});

const createRuntime = (initial: () => TestMessage[]) => {
  let messages = initial();
  const makeAdapter = () => ({
    messages,
    convertMessage: (message: TestMessage) => message,
    onNew: async () => {},
    onEdit: async () => {},
  });
  const core = new ExternalStoreRuntimeCore(makeAdapter());
  return {
    runtime: new AssistantRuntimeImpl(core),
    setMessages: (next: TestMessage[]) => {
      messages = next;
      core.setAdapter(makeAdapter());
    },
  };
};

afterEach(() => {
  cleanup();
  // Each case spies on console.error; a failure must not leave the spy
  // installed for the cases after it.
  vi.restoreAllMocks();
});

const MessageIndexId = () => {
  const id = useAuiState((s) => s.message.id);
  return <output data-testid="id">{id}</output>;
};

const AttachmentName = () => {
  const name = useAuiState((s) => s.attachment.name);
  return <output data-testid="name">{name}</output>;
};

describe("MessageByIndexProvider", () => {
  it("serves the last valid message across a shrink, then reports once", async () => {
    const { runtime, setMessages } = createRuntime(() => [
      { id: "a", role: "user" as const, content: "first" },
      { id: "b", role: "user" as const, content: "second" },
    ]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("MessageByIndexProvider:"),
      );

    const { getByTestId } = render(
      <AssistantRuntimeProvider runtime={runtime}>
        <MessageByIndexProvider index={1}>
          <MessageIndexId />
        </MessageByIndexProvider>
      </AssistantRuntimeProvider>,
    );

    expect(getByTestId("id").textContent).toBe("b");

    act(() => {
      flushTapSync(() =>
        setMessages([{ id: "a", role: "user" as const, content: "first" }]),
      );
    });

    // index 1 is out of bounds now; the cache still serves the last valid one
    expect(getByTestId("id").textContent).toBe("b");
    expect(reports()).toHaveLength(0);

    await act(async () => {});
    expect(reports()).toHaveLength(1);
  });

  it("throws for an index that was never in bounds", () => {
    const { runtime } = createRuntime(() => [
      { id: "a", role: "user" as const, content: "first" },
    ]);
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      render(
        <AssistantRuntimeProvider runtime={runtime}>
          <MessageByIndexProvider index={3}>
            <MessageIndexId />
          </MessageByIndexProvider>
        </AssistantRuntimeProvider>,
      ),
    ).toThrow();
  });
});

describe("MessageAttachmentByIndexProvider", () => {
  it("serves the last valid attachment across a shrink, then reports once", async () => {
    const { runtime, setMessages } = createRuntime(() => [
      {
        id: "a",
        role: "user" as const,
        content: "hi",
        attachments: [attachment("x", "x.png"), attachment("y", "y.png")],
      },
    ]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("MessageAttachmentByIndexProvider:"),
      );

    const { getByTestId } = render(
      <AssistantRuntimeProvider runtime={runtime}>
        <MessageByIdProvider id="a">
          <MessageAttachmentByIndexProvider index={1}>
            <AttachmentName />
          </MessageAttachmentByIndexProvider>
        </MessageByIdProvider>
      </AssistantRuntimeProvider>,
    );

    expect(getByTestId("name").textContent).toBe("y.png");

    act(() => {
      flushTapSync(() =>
        setMessages([
          {
            id: "a",
            role: "user" as const,
            content: "hi",
            attachments: [attachment("x", "x.png")],
          },
        ]),
      );
    });

    expect(getByTestId("name").textContent).toBe("y.png");
    expect(reports()).toHaveLength(0);

    await act(async () => {});
    expect(reports()).toHaveLength(1);
  });
});

describe("ComposerAttachmentByIndexProvider", () => {
  it("serves the last valid attachment across a shrink, then reports once", async () => {
    const { runtime } = createRuntime(() => [
      { id: "a", role: "user" as const, content: "hi" },
    ]);
    const composer = runtime.thread.composer;

    // A `CreateAttachment` goes straight to `complete`: no upload adapter is
    // involved, so the test does not need one.
    await act(async () => {
      await composer.addAttachment({
        name: "x.png",
        type: "image",
        content: [],
      });
      await composer.addAttachment({
        name: "y.png",
        type: "image",
        content: [],
      });
    });

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("ComposerAttachmentByIndexProvider:"),
      );

    const { getByTestId } = render(
      <AssistantRuntimeProvider runtime={runtime}>
        <ComposerAttachmentByIndexProvider index={1}>
          <AttachmentName />
        </ComposerAttachmentByIndexProvider>
      </AssistantRuntimeProvider>,
    );

    expect(getByTestId("name").textContent).toBe("y.png");

    // `removeAttachment` is core-internal; the public composer API only offers
    // `clearAttachments`, which shrinks the list to zero just the same. It is
    // async, but the shrink itself (`setAttachments([])`) happens before the
    // first await, so the sync `act` below lands inside the stale window;
    // awaiting the whole call would let the expiry microtask run first.
    expect(composer.getState().attachments).toHaveLength(2);
    act(() => {
      void composer.clearAttachments().catch(() => {});
    });

    // index 1 is out of bounds now; the cache still serves the last valid one
    expect(getByTestId("name").textContent).toBe("y.png");
    expect(reports()).toHaveLength(0);

    await act(async () => {});
    expect(reports()).toHaveLength(1);
  });

  it("throws for a composer index that was never in bounds", () => {
    const { runtime } = createRuntime(() => [
      { id: "a", role: "user" as const, content: "first" },
    ]);
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      render(
        <AssistantRuntimeProvider runtime={runtime}>
          <ComposerAttachmentByIndexProvider index={0}>
            <AttachmentName />
          </ComposerAttachmentByIndexProvider>
        </AssistantRuntimeProvider>,
      ),
    ).toThrow();
  });
});
