import { Activity, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "ink-testing-library";
import { ReadonlyThreadProvider } from "@assistant-ui/core/react";
import {
  ToolFallback,
  type ToolFallbackProps,
} from "../primitives/toolCall/ToolFallback";

type InputHandler = (input: string, key: { return?: boolean }) => void;
const inputHandlers = vi.hoisted(() => [] as InputHandler[]);

vi.mock("ink", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ink")>();
  return {
    ...actual,
    useFocus: () => ({ isFocused: true }),
    useInput: (handler: InputHandler, options?: { isActive?: boolean }) => {
      if (options?.isActive !== false) inputHandlers.push(handler);
    },
  };
});

const awaitingAction: ToolFallbackProps = {
  type: "tool-call",
  toolCallId: "tool-call-1",
  toolName: "search",
  args: {},
  argsText: "{}",
  status: { type: "requires-action", reason: "interrupt" },
};

const renderFrame = async (node: ReactElement) => {
  const instance = render(node);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return instance.lastFrame() ?? "";
};

afterEach(() => {
  cleanup();
  inputHandlers.length = 0;
});

describe("ToolFallback", () => {
  it("removes terminal controls from tool name, arguments, and result", async () => {
    const frame = await renderFrame(
      <ToolFallback
        expanded
        type="tool-call"
        toolCallId="tool-call-1"
        toolName={"search\x1b]8;;https://wrong.example\x07"}
        args={{}}
        argsText={"raw\x1b[2Jargs"}
        result={"safe\x1b]52;c;YWJj\x07result"}
        status={{ type: "complete" }}
      />,
    );

    expect(frame).toContain("search");
    expect(frame).toContain("rawargs");
    expect(frame).toContain("saferesult");
    expect(frame).not.toContain("\x1b]8");
    expect(frame).not.toContain("\x1b]52");
    expect(frame).not.toContain("\x1b[2J");
  });

  it("truncates expanded error output with maxResultLines", async () => {
    const frame = await renderFrame(
      <ToolFallback
        expanded
        maxResultLines={2}
        type="tool-call"
        toolCallId="tool-call-1"
        toolName="search"
        args={{}}
        argsText="{}"
        result={"line 1\nline 2\nline 3\nline 4"}
        isError
        status={{ type: "incomplete", reason: "error", error: "boom" }}
      />,
    );

    expect(frame).toContain("Error:");
    expect(frame).toContain("line 1");
    expect(frame).toContain("line 2");
    expect(frame).toContain("... (2 more lines)");
    expect(frame).not.toContain("line 3");
    expect(frame).not.toContain("line 4");
  });

  it("offers Allow and Deny when respondToApproval is provided", async () => {
    const frame = await renderFrame(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-1",
          display: "decision",
          prompt: "Delete the generated files?",
        }}
        respondToApproval={async () => {}}
      />,
    );

    expect(frame).toContain("Delete the generated files?");
    expect(frame).toContain("Allow");
    expect(frame).toContain("Deny");
    expect(frame).not.toContain("Waiting for approval");
  });

  it("sends the selected decision to the approval handler", async () => {
    const respondToApproval = vi.fn().mockResolvedValue(undefined);
    render(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: true });

    cleanup();
    inputHandlers.length = 0;
    render(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(respondToApproval).toHaveBeenNthCalledWith(2, { approved: false });
  });

  it("does not fabricate Allow/Deny for a select approval request", async () => {
    const frame = await renderFrame(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-1",
          display: "select",
        }}
        respondToApproval={async () => {}}
      />,
    );

    expect(frame).toContain("Waiting for approval");
    expect(frame).not.toContain("Allow");
    expect(frame).not.toContain("Deny");
  });

  it("waits when a decision request supplies explicit options", async () => {
    const frame = await renderFrame(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-1",
          display: "decision",
          options: [{ id: "once", kind: "allow-once", label: "Once" }],
        }}
        respondToApproval={async () => {}}
      />,
    );

    expect(frame).toContain("Waiting for approval");
    expect(frame).not.toContain("Allow");
    expect(frame).not.toContain("Deny");
  });

  it("waits when the approval has already been resolved", async () => {
    const frame = await renderFrame(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", approved: true }}
        respondToApproval={async () => {}}
      />,
    );

    expect(frame).toContain("Waiting for approval");
    expect(frame).not.toContain("Allow");
    expect(frame).not.toContain("Deny");
  });

  it("shows the pending prompt without approval controls in a readonly thread", async () => {
    const respondToApproval = vi.fn();
    const frame = await renderFrame(
      <ReadonlyThreadProvider messages={[]}>
        <ToolFallback
          {...awaitingAction}
          approval={{
            id: "approval-1",
            display: "decision",
            prompt: "Deploy to production?",
          }}
          respondToApproval={respondToApproval}
        />
      </ReadonlyThreadProvider>,
    );

    expect(frame).toContain("Deploy to production?");
    expect(frame).toContain("Waiting for approval");
    expect(frame).not.toContain("Allow");
    expect(frame).not.toContain("Deny");
    expect(respondToApproval).not.toHaveBeenCalled();
  });

  it("waits when a decision response is not available", async () => {
    const frame = await renderFrame(<ToolFallback {...awaitingAction} />);

    expect(frame).toContain("Waiting for approval");
    expect(frame).not.toContain("Allow");
    expect(frame).not.toContain("Deny");
  });

  it("reports a rejected approval response without leaving an unhandled rejection", async () => {
    const error = new Error("approval failed");
    const respondToApproval = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(undefined);
    const instance = render(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: true });
    expect(instance.lastFrame()).toContain(error.message);

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenNthCalledWith(2, { approved: true });
  });

  it("ignores repeated input while an approval response is pending", async () => {
    let resolveApproval!: () => void;
    const pending = new Promise<void>((resolve) => {
      resolveApproval = resolve;
    });
    const respondToApproval = vi.fn().mockReturnValue(pending);
    render(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledOnce();

    resolveApproval();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it("allows answering a follow-up approval request after a previous response succeeds", async () => {
    const respondToApproval = vi.fn().mockResolvedValue(undefined);
    const instance = render(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-1",
          display: "decision",
          prompt: "Step 1?",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(1);
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: true });

    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-2",
          display: "decision",
          prompt: "Step 2?",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(2);
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
  });

  it("resets approval lock and error when leaving and re-entering requires-action", async () => {
    const respondToApproval = vi
      .fn()
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValue(undefined);
    const instance = render(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(instance.lastFrame()).toContain("temporary failure");

    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        status={{ type: "running" }}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(instance.lastFrame()).not.toContain("temporary failure");

    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(2);

    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        status={{ type: "running" }}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );
    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        approval={{ id: "approval-1", display: "decision" }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(3);
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
  });

  it("keeps the approval lock and error across collapse and reopen for the same request", async () => {
    let rejectFirst!: (reason?: unknown) => void;
    const first = new Promise<void>((_resolve, reject) => {
      rejectFirst = reject;
    });
    const respondToApproval = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(undefined);
    const approval = {
      id: "approval-1",
      display: "decision" as const,
      prompt: "Step 1?",
    };
    const instance = render(
      <ToolFallback
        {...awaitingAction}
        expanded
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(1);

    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        expanded={false}
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        expanded
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(1);

    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        expanded={false}
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    rejectFirst(new Error("failed while collapsed"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        expanded
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(instance.lastFrame()).toContain("failed while collapsed");

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(2);
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
  });

  it("shows a rejection and unlocks retry when hidden and restored via Activity", async () => {
    let rejectFirst!: (reason?: unknown) => void;
    const first = new Promise<void>((_resolve, reject) => {
      rejectFirst = reject;
    });
    const respondToApproval = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(undefined);
    const approval = {
      id: "approval-1",
      display: "decision" as const,
      prompt: "Step 1?",
    };
    const instance = render(
      <Activity mode="visible">
        <ToolFallback
          {...awaitingAction}
          approval={approval}
          respondToApproval={respondToApproval}
        />
      </Activity>,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(1);

    instance.rerender(
      <Activity mode="hidden">
        <ToolFallback
          {...awaitingAction}
          approval={approval}
          respondToApproval={respondToApproval}
        />
      </Activity>,
    );
    rejectFirst(new Error("failed while hidden"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    inputHandlers.length = 0;
    instance.rerender(
      <Activity mode="visible">
        <ToolFallback
          {...awaitingAction}
          approval={approval}
          respondToApproval={respondToApproval}
        />
      </Activity>,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(instance.lastFrame()).toContain("failed while hidden");

    inputHandlers[1]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(2);
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
  });

  it("ignores a late rejection from a superseded approval request", async () => {
    let rejectFirst!: (reason?: unknown) => void;
    const first = new Promise<void>((_resolve, reject) => {
      rejectFirst = reject;
    });
    const respondToApproval = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(new Promise(() => {}));
    const instance = render(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-1",
          display: "decision",
          prompt: "Step 1?",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    inputHandlers.length = 0;
    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-2",
          display: "decision",
          prompt: "Step 2?",
        }}
        respondToApproval={respondToApproval}
      />,
    );
    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    inputHandlers.length = 0;
    rejectFirst(new Error("stale failure"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(instance.lastFrame()).not.toContain("stale failure");

    instance.rerender(
      <ToolFallback
        {...awaitingAction}
        approval={{
          id: "approval-2",
          display: "decision",
          prompt: "Step 2?",
        }}
        respondToApproval={respondToApproval}
      />,
    );
    inputHandlers[0]?.("", { return: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respondToApproval).toHaveBeenCalledTimes(2);
  });

  it("shows the error icon for a completed tool call that errored", async () => {
    const frame = await renderFrame(
      <ToolFallback
        type="tool-call"
        toolCallId="tool-call-1"
        toolName="run_tests"
        args={{}}
        argsText="{}"
        result="FAIL: 1 test failed"
        isError
        status={{ type: "complete" }}
      />,
    );

    expect(frame).toContain("x");
    expect(frame).toContain("run_tests");
    expect(frame).toContain("Error:");
    expect(frame).not.toContain("+");
  });
});
