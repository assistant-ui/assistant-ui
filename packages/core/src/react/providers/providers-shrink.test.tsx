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
import { MessageAttachmentByIndexProvider } from "./AttachmentByIndexProvider";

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

const staleReports = (spy: ReturnType<typeof vi.spyOn>, name: string) => () =>
  spy.mock.calls.filter((call) => String(call[0]).startsWith(`${name}:`));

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
    const reports = staleReports(error, "MessageByIndexProvider");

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
    const reports = staleReports(error, "MessageAttachmentByIndexProvider");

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
