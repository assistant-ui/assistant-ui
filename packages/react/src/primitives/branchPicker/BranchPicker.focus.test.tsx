/** @vitest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  AssistantRuntimeProvider,
  useLocalRuntime,
} from "@assistant-ui/core/react";
import {
  type AssistantRuntime,
  ExportedMessageRepository,
} from "@assistant-ui/core";
import { AuiIf } from "@assistant-ui/store";
import { ThreadPrimitiveRoot } from "../thread/ThreadRoot";
import { ThreadPrimitiveViewportProvider } from "../../context/providers/ThreadViewportProvider";
import {
  ThreadPrimitiveMessageByIndex,
  ThreadPrimitiveMessages,
} from "../thread/ThreadMessages";
import { BranchPickerPrimitiveRoot } from "./BranchPickerRoot";
import { BranchPickerPrimitivePrevious } from "./BranchPickerPrevious";
import { BranchPickerPrimitiveNext } from "./BranchPickerNext";
import { BranchPickerPrimitiveNumber } from "./BranchPickerNumber";

const assistantReply = (id: string) => ({
  parentId: "question",
  message: {
    id,
    role: "assistant" as const,
    content: [{ type: "text" as const, text: id }],
  },
});

const branchedHistory = (headId: string) =>
  ExportedMessageRepository.fromBranchableArray(
    [
      {
        parentId: null,
        message: {
          id: "question",
          role: "user",
          content: [{ type: "text", text: "question" }],
        },
      },
      assistantReply("reply-1"),
      assistantReply("reply-2"),
      assistantReply("reply-3"),
    ],
    { headId },
  );

const Provider = ({
  onRuntime,
  children,
}: PropsWithChildren<{ onRuntime: (runtime: AssistantRuntime) => void }>) => {
  const runtime = useLocalRuntime({ run: async () => ({ content: [] }) });
  onRuntime(runtime);
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
};

const AssistantMessage = () => (
  <BranchPickerPrimitiveRoot>
    <BranchPickerPrimitivePrevious>
      Previous branch
    </BranchPickerPrimitivePrevious>
    <span data-testid="branch-number">
      <BranchPickerPrimitiveNumber />
    </span>
    <BranchPickerPrimitiveNext>Next branch</BranchPickerPrimitiveNext>
  </BranchPickerPrimitiveRoot>
);

const keyedById = (
  <ThreadPrimitiveMessages>
    {({ message }) =>
      message.role === "assistant" ? <AssistantMessage /> : null
    }
  </ThreadPrimitiveMessages>
);

const Thread = ({
  onRuntime,
  children,
}: {
  onRuntime: (runtime: AssistantRuntime) => void;
  children: ReactNode;
}) => (
  <Provider onRuntime={onRuntime}>
    <ThreadPrimitiveRoot>
      <ThreadPrimitiveViewportProvider>
        {children}
      </ThreadPrimitiveViewportProvider>
    </ThreadPrimitiveRoot>
  </Provider>
);

const setup = (
  headId: string,
  control: "Previous" | "Next",
  messages: ReactNode = keyedById,
) => {
  let runtime: AssistantRuntime | undefined;
  const onRuntime = (value: AssistantRuntime) => {
    runtime = value;
  };
  const { rerender } = render(
    <Thread onRuntime={onRuntime}>{messages}</Thread>,
  );
  act(() => runtime!.thread.import(branchedHistory(headId)));
  const button = screen.getByRole("button", { name: `${control} branch` });
  act(() => button.focus());
  return {
    button,
    runtime: runtime!,
    rerender: (next: ReactNode) =>
      rerender(<Thread onRuntime={onRuntime}>{next}</Thread>),
  };
};

const switchedTo = async (branchNumber: string) => {
  await screen.findByText(branchNumber, {
    selector: '[data-testid="branch-number"]',
  });
};

describe("BranchPickerPrimitive focus after a branch switch", () => {
  it("keeps keyboard focus on Next in the message that replaces the old one", async () => {
    const { button: next } = setup("reply-1", "Next");

    fireEvent.click(next);
    await switchedTo("2");

    expect(next.isConnected).toBe(false);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Next branch" }),
    );
  });

  it("keeps keyboard focus on Previous in the message that replaces the old one", async () => {
    const { button: previous } = setup("reply-3", "Previous");

    fireEvent.click(previous);
    await switchedTo("2");

    expect(previous.isConnected).toBe(false);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Previous branch" }),
    );
  });

  it("moves keyboard focus to Previous when Next reaches the last branch", async () => {
    const { button: next } = setup("reply-2", "Next");

    fireEvent.click(next);
    await switchedTo("3");

    expect(screen.getByRole("button", { name: "Next branch" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Previous branch" }),
    );
  });

  it("moves keyboard focus to Next when Previous reaches the first branch", async () => {
    const { button: previous } = setup("reply-2", "Previous");

    fireEvent.click(previous);
    await switchedTo("1");

    expect(
      screen.getByRole("button", { name: "Previous branch" }),
    ).toHaveProperty("disabled", true);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Next branch" }),
    );
  });

  it("leaves focus alone after a pointer activation", async () => {
    const { button: next } = setup("reply-1", "Next");

    fireEvent.click(next, { detail: 1 });
    await switchedTo("2");

    expect(next.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it("drops the handoff when the replacing message renders no picker", async () => {
    const { button: next, runtime } = setup(
      "reply-1",
      "Next",
      <ThreadPrimitiveMessages>
        {({ message }) =>
          message.id === "reply-2" ? (
            <p>Pickerless reply</p>
          ) : message.role === "assistant" ? (
            <AssistantMessage />
          ) : null
        }
      </ThreadPrimitiveMessages>,
    );

    fireEvent.click(next);
    await screen.findByText("Pickerless reply");
    act(() =>
      runtime.thread
        .getMessageById("reply-2")
        .switchToBranch({ position: "previous" }),
    );
    await switchedTo("1");

    expect(document.activeElement).toBe(document.body);
  });

  it("drops the handoff when the switch keeps the picker mounted", async () => {
    const byIndex = (key: string) => (
      <AuiIf condition={(s) => s.thread.messages.length > 1}>
        <ThreadPrimitiveMessageByIndex
          key={key}
          index={1}
          components={{ Message: AssistantMessage }}
        />
      </AuiIf>
    );
    const { button: next, rerender } = setup("reply-1", "Next", byIndex("a"));

    fireEvent.click(next);
    await switchedTo("2");
    expect(document.activeElement).toBe(next);
    act(() => next.blur());
    rerender(byIndex("b"));

    expect(next.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});
