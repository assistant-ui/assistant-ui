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
import { PartByIndexProvider } from "./PartByIndexProvider";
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
  content: string | readonly { type: "text"; text: string }[];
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

const flushExpiry = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MessageIndexId = () => {
  const id = useAuiState((s) => s.message.id);
  return <output data-testid="id">{id}</output>;
};

const PartText = () => {
  const text = useAuiState((s) => (s.part.type === "text" ? s.part.text : ""));
  return <output data-testid="part-text">{text}</output>;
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

    expect(getByTestId("id").textContent).toBe("b");
    expect(reports()).toHaveLength(0);

    await act(flushExpiry);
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

describe("PartByIndexProvider", () => {
  it("serves the last valid part across a shrink, then reports once", async () => {
    const { runtime, setMessages } = createRuntime(() => [
      {
        id: "a",
        role: "user" as const,
        content: [
          { type: "text", text: "first" },
          { type: "text", text: "second" },
        ],
      },
    ]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reports = () =>
      error.mock.calls.filter((call) =>
        String(call[0]).startsWith("PartByIndexProvider:"),
      );

    const { getByTestId } = render(
      <AssistantRuntimeProvider runtime={runtime}>
        <MessageByIdProvider id="a">
          <PartByIndexProvider index={1}>
            <PartText />
          </PartByIndexProvider>
        </MessageByIdProvider>
      </AssistantRuntimeProvider>,
    );

    expect(getByTestId("part-text").textContent).toBe("second");

    act(() => {
      flushTapSync(() =>
        setMessages([
          {
            id: "a",
            role: "user" as const,
            content: [{ type: "text", text: "first" }],
          },
        ]),
      );
    });

    expect(getByTestId("part-text").textContent).toBe("second");
    expect(reports()).toHaveLength(0);

    await act(flushExpiry);
    expect(reports()).toHaveLength(1);
  });

  it("throws for an index that was never in bounds", () => {
    const { runtime } = createRuntime(() => [
      {
        id: "a",
        role: "user" as const,
        content: [{ type: "text", text: "first" }],
      },
    ]);
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      render(
        <AssistantRuntimeProvider runtime={runtime}>
          <MessageByIdProvider id="a">
            <PartByIndexProvider index={3}>
              <PartText />
            </PartByIndexProvider>
          </MessageByIdProvider>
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

    await act(flushExpiry);
    expect(reports()).toHaveLength(1);
  });
});

describe("ComposerAttachmentByIndexProvider", () => {
  it("serves the last valid attachment across a shrink, then reports once", async () => {
    const { runtime } = createRuntime(() => [
      { id: "a", role: "user" as const, content: "hi" },
    ]);
    const composer = runtime.thread.composer;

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

    // `clearAttachments` is async, but `setAttachments([])` runs synchronously
    // before its first await; awaiting the whole call would let expiry fire first.
    expect(composer.getState().attachments).toHaveLength(2);
    let clearing!: Promise<void>;
    act(() => {
      clearing = composer.clearAttachments();
    });

    expect(getByTestId("name").textContent).toBe("y.png");
    expect(reports()).toHaveLength(0);

    await act(flushExpiry);
    expect(reports()).toHaveLength(1);
    await clearing;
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
