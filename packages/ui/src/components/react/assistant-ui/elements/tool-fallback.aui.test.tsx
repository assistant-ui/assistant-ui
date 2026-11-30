import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef, useLayoutEffect, useRef } from "react";
import type { ToolCallMessagePartProps } from "@assistant-ui/react";

import { ToolFallback, ToolFallbackApproval } from "./tool-fallback.aui";

const stubs = vi.hoisted(() => ({
  useScrollLock: () => () => {},
  useToolCallElapsed: () => undefined,
  voice: { active: false },
  capabilities: { answerToolCall: true },
}));

vi.mock("@assistant-ui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/react")>()),
  useScrollLock: stubs.useScrollLock,
  useToolCallElapsed: stubs.useToolCallElapsed,
  useAuiState: (selector: (state: unknown) => unknown) =>
    selector({
      thread: {
        voice: stubs.voice.active ? {} : undefined,
        capabilities: stubs.capabilities,
      },
    }),
}));

const pendingApproval = { id: "req_1" };

const button = (name: string) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;

afterEach(cleanup);

const renderTool = (props: Partial<ToolCallMessagePartProps> = {}) => {
  const part = {
    type: "tool-call",
    toolCallId: "call-1",
    toolName: "test-tool",
    args: {},
    argsText: "{}",
    status: { type: "requires-action", reason: "interrupt" },
    ...props,
  } as ToolCallMessagePartProps;

  return render(<ToolFallback {...part} />);
};

describe("ToolFallback", () => {
  it("shows a queued reply and its answer only while delivery is pending", () => {
    const view = renderTool({
      status: { type: "complete" },
      result: "approved",
      responseDeliveryStatus: "queued",
    });
    expect(view.container.textContent).toContain("Reply queued, not sent yet");
    fireEvent.click(
      screen.getByRole("button", { name: /Reply queued, not sent yet/ }),
    );
    expect(view.container.textContent).toContain("approved");

    view.rerender(
      <ToolFallback
        type="tool-call"
        toolCallId="call-1"
        toolName="test-tool"
        args={{}}
        argsText="{}"
        status={{ type: "complete" }}
        result="approved"
        addResult={vi.fn()}
        resume={vi.fn()}
        respondToApproval={vi.fn(async () => {})}
      />,
    );
    expect(view.container.textContent).not.toContain(
      "Reply queued, not sent yet",
    );
    expect(view.container.textContent).toContain("approved");
  });

  it("forwards the approval ref through its receipt and clears it on unmount", () => {
    const ref = createRef<HTMLDivElement>();
    const view = render(
      <ToolFallbackApproval ref={ref} approval={pendingApproval} />,
    );
    const group = view.container.querySelector(
      '[data-slot="tool-fallback-approval"]',
    );
    expect(group).not.toBeNull();
    expect(ref.current).toBe(group);

    view.rerender(
      <ToolFallbackApproval
        ref={ref}
        approval={{ ...pendingApproval, approved: true }}
      />,
    );
    const receipt = view.container.querySelector(
      '[data-slot="tool-fallback-approval-receipt"]',
    );
    expect(receipt).not.toBeNull();
    expect(ref.current).toBe(receipt);

    view.unmount();
    expect(ref.current).toBeNull();
  });

  it("preserves focus assigned during the answer commit", () => {
    function Composer({ answered }: { answered: boolean }) {
      const ref = useRef<HTMLInputElement>(null);
      useLayoutEffect(() => {
        if (answered) ref.current?.focus();
      }, [answered]);
      return <input ref={ref} aria-label="Composer" />;
    }
    const renderRequest = (answered: boolean) => (
      <>
        <Composer answered={answered} />
        <ToolFallback
          {...({
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "test-tool",
            args: {},
            argsText: "{}",
            status: answered
              ? { type: "running" }
              : { type: "requires-action", reason: "interrupt" },
            interrupt: answered ? undefined : { type: "human", payload: {} },
            resume: vi.fn(),
            addResult: vi.fn(),
            respondToApproval: vi.fn(async () => {}),
          } as ToolCallMessagePartProps)}
        />
      </>
    );
    const view = render(renderRequest(false));
    button("Allow").focus();
    view.rerender(renderRequest(true));
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Composer" }),
    );
  });

  it("renders non-JSON tool values without throwing", () => {
    const circular: { self?: unknown } = {};
    circular.self = circular;

    const view = render(<ToolFallback.Result result={1n} />);
    expect(view.container.textContent).toContain("1");

    view.rerender(<ToolFallback.Result result={circular} />);
    expect(view.container.textContent).toContain("[object Object]");

    view.rerender(
      <ToolFallback.Error
        status={{ type: "incomplete", reason: "error", error: 1n }}
      />,
    );
    expect(view.container.textContent).toContain("1");

    view.rerender(
      <ToolFallback.Error
        status={{ type: "incomplete", reason: "error", error: false }}
      />,
    );
    expect(view.container.textContent).toContain("false");

    view.rerender(
      <ToolFallback.Error
        status={{
          type: "incomplete",
          reason: "error",
          error: new Error("tool failed"),
        }}
      />,
    );
    expect(view.container.textContent).toContain("Error: tool failed");
  });

  it("renders a placeholder when a result cannot be converted to text", () => {
    const result = {
      toJSON() {
        throw new Error("cannot serialize");
      },
      [Symbol.toPrimitive]() {
        throw new Error("cannot convert");
      },
    };

    render(<ToolFallback.Result result={result} />);

    expect(screen.getByText("[Unserializable value]")).toBeTruthy();

    const error = new Error("cannot convert");
    error.toString = () => {
      throw new Error("cannot convert");
    };

    const view = render(
      <ToolFallback.Error
        status={{ type: "incomplete", reason: "error", error }}
      />,
    );
    expect(view.container.textContent).toContain("[Unserializable value]");
  });

  it("keeps the output a cancelled tool streamed before it was cut off", () => {
    const view = renderTool({
      status: { type: "incomplete", reason: "cancelled" },
      result: "partial output",
    });

    expect(view.container.textContent).toContain("Cancelled tool: test-tool");
    fireEvent.click(screen.getByRole("button", { name: /Cancelled tool/ }));
    expect(view.container.textContent).toContain("partial output");
  });

  it.each([
    [{ type: "running" }, "Running tool: test-tool"],
    [
      { type: "requires-action", reason: "interrupt" },
      "Waiting on tool: test-tool",
    ],
    [{ type: "incomplete", reason: "error" }, "Interrupted tool: test-tool"],
    [{ type: "incomplete", reason: "length" }, "Interrupted tool: test-tool"],
    [{ type: "incomplete", reason: "cancelled" }, "Cancelled tool: test-tool"],
    [{ type: "complete" }, "Used tool: test-tool"],
  ] as const)("names the %o call", (status, label) => {
    renderTool({ status });

    expect(screen.getByRole("button", { name: label })).toBeTruthy();
  });

  it.each([
    [
      "thrown",
      { status: { type: "complete" }, result: "Error: connect ECONNREFUSED" },
    ],
    [
      "denied",
      {
        status: { type: "complete" },
        approval: { id: "approval-1", approved: false },
        result: { error: "Tool approval denied" },
      },
    ],
    [
      "cut off after an error result",
      {
        status: { type: "incomplete", reason: "error" },
        result: "Error: connect ECONNREFUSED",
      },
    ],
  ] as const)("names a %s call as failed", (_, props) => {
    renderTool({ isError: true, ...props });

    expect(
      screen.getByRole("button", { name: "Failed tool: test-tool" }),
    ).toBeTruthy();
  });

  it("does not offer a fabricated result for an unprojected interrupt", () => {
    renderTool({ addResult: vi.fn() });

    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
  });

  it("responds to a projected approval", () => {
    const respondToApproval = vi.fn();
    renderTool({ approval: { id: "approval-1" }, respondToApproval });

    fireEvent.click(screen.getByRole("button", { name: "Allow" }));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: true });
  });

  it("locks approval controls while a voice session is connected", () => {
    const respondToApproval = vi.fn();
    stubs.voice.active = true;
    try {
      renderTool({ approval: { id: "approval-1" }, respondToApproval });
      const allow = button("Allow");
      expect(allow.disabled).toBe(true);
      fireEvent.click(allow);
      expect(respondToApproval).not.toHaveBeenCalled();
    } finally {
      stubs.voice.active = false;
    }
  });

  it("shows the prompt without controls when the thread cannot answer", () => {
    const respondToApproval = vi.fn();
    stubs.capabilities.answerToolCall = false;
    try {
      const view = renderTool({
        approval: {
          id: "approval-1",
          prompt: "Deploy to production?",
          options: [
            { id: "once", kind: "allow-once" },
            { id: "reject", kind: "reject-once" },
          ],
        },
        respondToApproval,
      });
      const approval = view.container.querySelector(
        '[data-slot="tool-fallback-approval"]',
      );
      expect(approval?.textContent).toBe("Deploy to production?");
      expect(approval?.querySelector("button, textarea")).toBeNull();
    } finally {
      stubs.capabilities.answerToolCall = true;
    }
  });

  it("renders nothing for a waiting call without a prompt when the thread cannot answer", () => {
    stubs.capabilities.answerToolCall = false;
    try {
      const view = renderTool({
        interrupt: { type: "human", payload: {} },
        resume: vi.fn(),
      });
      expect(
        view.container.querySelector('[data-slot="tool-fallback-approval"]'),
      ).toBeNull();
    } finally {
      stubs.capabilities.answerToolCall = true;
    }
  });

  it("resumes a part-level interrupt", () => {
    const resume = vi.fn();
    renderTool({ interrupt: { type: "human", payload: {} }, resume });

    fireEvent.click(screen.getByRole("button", { name: "Allow" }));

    expect(resume).toHaveBeenCalledWith({ approved: true });
  });

  it("accepts another interrupt after the run resumes", () => {
    const resume = vi.fn();
    const part = {
      type: "tool-call",
      toolCallId: "call-1",
      toolName: "test-tool",
      args: {},
      argsText: "{}",
      status: { type: "requires-action", reason: "interrupt" },
      interrupt: { type: "human", payload: { step: 1 } },
      resume,
      addResult: vi.fn(),
      respondToApproval: vi.fn(async () => {}),
    } satisfies ToolCallMessagePartProps;
    const view = render(<ToolFallback {...part} />);
    fireEvent.click(button("Allow"));
    expect(button("Allow").disabled).toBe(true);

    view.rerender(
      <ToolFallback
        {...part}
        status={{ type: "running" }}
        interrupt={undefined}
      />,
    );
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();

    view.rerender(
      <ToolFallback
        {...part}
        interrupt={{ type: "human", payload: { step: 2 } }}
      />,
    );
    expect(button("Deny").disabled).toBe(false);
    fireEvent.click(button("Deny"));
    expect(resume.mock.calls).toEqual([
      [{ approved: true }],
      [{ approved: false }],
    ]);
  });

  it.each(["resume", "addResult"] as const)(
    "returns focus to the trigger after %s settles",
    (answerPath) => {
      const resume = vi.fn();
      const addResult = vi.fn();
      const initialStatus: ToolCallMessagePartProps["status"] = {
        type: "requires-action",
        reason: answerPath === "resume" ? "interrupt" : "tool-calls",
      };
      const interrupt =
        answerPath === "resume"
          ? { type: "human" as const, payload: {} }
          : undefined;
      const renderRequest = (
        status: ToolCallMessagePartProps["status"],
        requestInterrupt: ToolCallMessagePartProps["interrupt"],
      ) => {
        const props = {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "test-tool",
          args: {},
          argsText: "{}",
          status,
          interrupt: requestInterrupt,
          addResult,
          resume,
          respondToApproval: vi.fn(async () => {}),
        } as ToolCallMessagePartProps;
        return <ToolFallback {...props} />;
      };
      const view = render(renderRequest(initialStatus, interrupt));
      const allow = button("Allow");
      allow.focus();
      fireEvent.click(allow);
      expect(answerPath === "resume" ? resume : addResult).toHaveBeenCalled();

      view.rerender(renderRequest({ type: "running" }, undefined));

      expect(document.activeElement).toBe(
        view.container.querySelector('[data-slot="tool-fallback-trigger"]'),
      );
    },
  );

  it.each([
    { type: "complete", reason: "unknown" },
    { type: "incomplete", reason: "error" },
  ] as const)(
    "returns focus when an answered request finishes without a receipt: $type",
    (terminalStatus) => {
      const approval = { id: "request" };
      const respondToApproval = vi.fn(async () => {});
      const request = (status: ToolCallMessagePartProps["status"]) => (
        <ToolFallback
          {...({
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "test-tool",
            args: {},
            argsText: "{}",
            approval,
            status,
            respondToApproval,
            resume: vi.fn(),
            addResult: vi.fn(),
          } as ToolCallMessagePartProps)}
        />
      );
      const view = render(
        request({ type: "requires-action", reason: "tool-calls" }),
      );
      button("Allow").focus();
      fireEvent.click(button("Allow"));
      view.rerender(request({ type: "running" }));
      expect(document.activeElement).toBe(
        view.container.querySelector('[data-slot="tool-fallback-approval"]'),
      );
      view.rerender(request(terminalStatus));
      expect(document.activeElement).toBe(
        view.container.querySelector('[data-slot="tool-fallback-trigger"]'),
      );
    },
  );

  it("does not reclaim focus after it leaves the answer controls", () => {
    const resume = vi.fn();
    const addResult = vi.fn();
    const composer = <input aria-label="Composer" />;
    const request = (status: ToolCallMessagePartProps["status"]) => {
      const props = {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "test-tool",
        args: {},
        argsText: "{}",
        status,
        interrupt: { type: "human", payload: {} },
        addResult,
        resume,
        respondToApproval: vi.fn(async () => {}),
      } as ToolCallMessagePartProps;
      return (
        <>
          <ToolFallback {...props} />
          {composer}
        </>
      );
    };
    const view = render(
      request({ type: "requires-action", reason: "interrupt" }),
    );
    button("Allow").focus();
    screen.getByRole("textbox", { name: "Composer" }).focus();

    view.rerender(request({ type: "running" }));

    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Composer" }),
    );
  });

  it("keeps the addResult fallback for tool-call actions", () => {
    const addResult = vi.fn();
    renderTool({
      status: {
        type: "requires-action",
        reason: "tool-calls",
      },
      addResult,
    });

    fireEvent.click(screen.getByRole("button", { name: "Allow" }));

    expect(addResult).toHaveBeenCalledWith("Approved by user");
  });

  it("renders custom-kind options declared by the request", () => {
    const respondToApproval = vi.fn();
    renderTool({
      approval: {
        id: "approval-1",
        options: [
          { id: "red", kind: "_red", label: "Red" },
          { id: "blue", kind: "_blue", label: "Blue" },
        ],
      },
      respondToApproval,
    });

    fireEvent.click(screen.getByRole("button", { name: "Blue" }));
    fireEvent.click(screen.getByRole("button", { name: "Red" }));

    expect(respondToApproval).toHaveBeenCalledExactlyOnceWith({
      optionId: "blue",
      approved: true,
    });
  });

  it("runs the confirmation step for a custom-kind option", () => {
    const respondToApproval = vi.fn();
    renderTool({
      approval: {
        id: "approval-1",
        options: [{ id: "red", kind: "_red", label: "Red", confirm: true }],
      },
      respondToApproval,
    });

    fireEvent.click(screen.getByRole("button", { name: "Red" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(respondToApproval).toHaveBeenCalledWith({
      optionId: "red",
      approved: true,
    });
  });

  it("keeps a refusal path when every declared option is a custom kind", () => {
    const respondToApproval = vi.fn();
    renderTool({
      approval: {
        id: "approval-1",
        options: [{ id: "red", kind: "_red", label: "Red" }],
      },
      respondToApproval,
    });

    fireEvent.click(screen.getByRole("button", { name: "Deny" }));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
  });

  it("keeps known-kind resolution when custom options are declared alongside", () => {
    const respondToApproval = vi.fn();
    renderTool({
      approval: {
        id: "approval-1",
        options: [
          { id: "allow", kind: "allow-once" },
          { id: "reject", kind: "reject-once" },
          { id: "red", kind: "_red", label: "Red" },
        ],
      },
      respondToApproval,
    });

    expect(screen.getByRole("button", { name: "Allow" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Red" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Deny" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Allow" }));

    expect(respondToApproval).toHaveBeenCalledWith({ optionId: "allow" });
  });

  it("falls back to the option id when a custom option has no label", () => {
    renderTool({
      approval: {
        id: "approval-1",
        options: [{ id: "escalate", kind: "_escalate" }],
      },
      respondToApproval: vi.fn(),
    });

    expect(screen.getByRole("button", { name: "escalate" })).toBeTruthy();
  });

  it("does not fabricate a result from the exported Approval seam", () => {
    const addResult = vi.fn();
    render(
      <ToolFallback.Approval
        status={{ type: "requires-action", reason: "interrupt" }}
        addResult={addResult}
      />,
    );

    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(addResult).not.toHaveBeenCalled();
  });
});

describe("settled approval receipts", () => {
  const receipt = () =>
    document.querySelector('[data-slot="tool-fallback-approval-receipt"]');

  it.each([
    { type: "running" },
    { type: "complete" },
    { type: "incomplete", reason: "cancelled" },
    { type: "incomplete", reason: "error" },
  ] satisfies ToolCallMessagePartProps["status"][])(
    "does not expose unanswered controls outside requires-action: %j",
    (status) => {
      renderTool({
        status,
        approval: pendingApproval,
        respondToApproval: vi.fn(async () => {}),
      });
      fireEvent.click(screen.getByText("test-tool"));
      expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
    },
  );

  it.each([true, false])(
    "keeps keyboard focus after an asynchronous decision (%s)",
    (approved) => {
      const respondToApproval = vi.fn(async () => {});
      const view = render(
        <ToolFallbackApproval
          approval={pendingApproval}
          respondToApproval={respondToApproval}
        />,
      );
      const control = button(approved ? "Allow" : "Deny");
      control.focus();
      fireEvent.click(control);
      expect(control.disabled).toBe(true);
      control.blur();
      expect(
        control
          .closest('[data-slot="tool-fallback-approval"]')
          ?.contains(document.activeElement),
      ).toBe(true);

      view.rerender(
        <ToolFallbackApproval
          approval={{ ...pendingApproval, approved }}
          respondToApproval={respondToApproval}
        />,
      );
      expect(document.activeElement).toBe(receipt());
      expect(receipt()?.getAttribute("tabindex")).toBe("-1");
    },
  );

  it.each([
    { type: "complete" },
    { type: "incomplete", reason: "cancelled" },
    { type: "incomplete", reason: "error" },
  ] satisfies ToolCallMessagePartProps["status"][])(
    "removes submitted controls when the run ends without a receipt: %j",
    async (status) => {
      const props = {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "test-tool",
        args: {},
        argsText: "{}",
        status: { type: "requires-action", reason: "tool-calls" },
        approval: pendingApproval,
        addResult: vi.fn(),
        resume: vi.fn(),
        respondToApproval: vi.fn(async () => {}),
      } satisfies ToolCallMessagePartProps;
      const view = render(<ToolFallback {...props} />);
      const allow = button("Allow");
      allow.focus();
      await act(async () => fireEvent.click(allow));
      expect(button("Allow").disabled).toBe(true);

      view.rerender(<ToolFallback {...props} status={status} />);

      expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
      expect(receipt()).toBeNull();
      expect(document.activeElement).toBe(
        view.container.querySelector('[data-slot="tool-fallback-trigger"]'),
      );
    },
  );

  it("keeps focus when a focused request expires without a submission", () => {
    const view = render(<ToolFallbackApproval approval={pendingApproval} />);
    button("Deny").focus();
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, resolution: "expired" }}
      />,
    );
    expect(document.activeElement).toBe(receipt());
  });

  it("retains focus ownership when a window blur keeps the active control", () => {
    const view = render(<ToolFallbackApproval approval={pendingApproval} />);
    const control = button("Allow");
    control.focus();
    fireEvent.blur(control, { relatedTarget: null });
    expect(document.activeElement).toBe(control);
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, resolution: "expired" }}
      />,
    );
    expect(document.activeElement).toBe(receipt());
  });

  it.each([true, false])(
    "keeps ToolFallback focus when status settles with approval: %s",
    (settleTogether) => {
      const respondToApproval = vi.fn(async () => {});
      const view = renderTool({ approval: pendingApproval, respondToApproval });
      const control = button("Allow");
      control.focus();
      fireEvent.click(control);
      control.blur();
      const runningTool = (approved?: boolean) => (
        <ToolFallback
          type="tool-call"
          toolCallId="call-1"
          toolName="test-tool"
          args={{}}
          argsText="{}"
          status={{ type: "running" }}
          approval={{ ...pendingApproval, approved }}
          addResult={vi.fn()}
          resume={vi.fn()}
          respondToApproval={respondToApproval}
        />
      );
      if (!settleTogether) {
        view.rerender(runningTool());
        expect(button("Allow").disabled).toBe(true);
      }
      view.rerender(runningTool(true));
      expect(document.activeElement).toBe(receipt());
      expect(receipt()?.textContent).toContain("Allowed");
    },
  );

  it.each(["req-1", "next-request"])(
    "allows a fresh response when the run requests action again (%s)",
    async (id) => {
      let rejectPrevious!: (error: Error) => void;
      const previousResponse = new Promise<void>((_, reject) => {
        rejectPrevious = reject;
      });
      const respondToApproval = vi.fn(() => previousResponse);
      const renderRequest = (running: boolean, approvalId = "req-1") => (
        <ToolFallback
          type="tool-call"
          toolCallId="call-1"
          toolName="test-tool"
          args={{}}
          argsText="{}"
          status={
            running
              ? { type: "running" }
              : { type: "requires-action", reason: "tool-calls" }
          }
          approval={{ id: approvalId }}
          addResult={vi.fn()}
          resume={vi.fn()}
          respondToApproval={respondToApproval}
        />
      );
      const view = render(renderRequest(false));
      button("Allow").focus();
      fireEvent.click(button("Allow"));
      expect(button("Allow").disabled).toBe(true);
      view.rerender(renderRequest(true));
      expect(button("Allow").disabled).toBe(true);
      view.rerender(renderRequest(false, id));
      expect(button("Allow").disabled).toBe(false);
      expect(document.activeElement).toBe(
        button("Allow").closest('[data-slot="tool-fallback-approval"]'),
      );
      respondToApproval.mockImplementation(() => new Promise<void>(() => {}));
      fireEvent.click(button("Deny"));
      await act(async () => rejectPrevious(new Error("Old attempt failed")));
      expect(button("Deny").disabled).toBe(true);
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );

  it.each(["composer", "body", "terminal"])(
    "does not move focus back into the approval on re-entry after leaving it (%s)",
    (departure) => {
      const renderRequest = (
        type: "requires-action" | "running" | "complete",
      ) => (
        <>
          <ToolFallback
            type="tool-call"
            toolCallId="call-1"
            toolName="test-tool"
            args={{}}
            argsText="{}"
            status={
              type === "complete"
                ? { type }
                : type === "requires-action"
                  ? { type, reason: "tool-calls" }
                  : { type }
            }
            approval={{ id: "req-1" }}
            addResult={vi.fn()}
            resume={vi.fn()}
            respondToApproval={() => new Promise<void>(() => {})}
          />
          <input aria-label="Composer" />
        </>
      );
      const view = render(renderRequest("requires-action"));
      button("Allow").focus();
      fireEvent.click(button("Allow"));
      view.rerender(renderRequest("running"));
      const composer = screen.getByRole("textbox", { name: "Composer" });
      if (departure === "terminal") {
        view.rerender(renderRequest("complete"));
      } else {
        composer.focus();
        if (departure === "body") composer.blur();
      }
      view.rerender(renderRequest("requires-action"));
      expect(button("Allow").disabled).toBe(false);
      expect(document.activeElement).toBe(
        departure === "composer"
          ? composer
          : departure === "terminal"
            ? view.container.querySelector(
                '[data-slot="tool-fallback-trigger"]',
              )
            : document.body,
      );
    },
  );

  it("does not move focus from another control while a decision is pending", () => {
    const respondToApproval = vi.fn(async () => {});
    const content = (approved?: boolean) => (
      <>
        <input aria-label="Message" />
        <ToolFallbackApproval
          approval={{ ...pendingApproval, approved }}
          respondToApproval={respondToApproval}
        />
      </>
    );
    const view = render(content());
    const control = button("Allow");
    control.focus();
    fireEvent.click(control);
    const composer = screen.getByRole("textbox", { name: "Message" });
    composer.focus();
    view.rerender(content(true));
    expect(document.activeElement).toBe(composer);
  });

  it("does not reclaim focus after the user leaves an unanswered request", () => {
    const view = render(<ToolFallbackApproval approval={pendingApproval} />);
    const control = button("Allow");
    control.focus();
    control.blur();
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, approved: true }}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it("forgets the pending request after focus moves away and is cleared", () => {
    const respondToApproval = vi.fn(async () => {});
    const content = (approved?: boolean) => (
      <>
        <input aria-label="Message" />
        <ToolFallbackApproval
          approval={{ ...pendingApproval, approved }}
          respondToApproval={respondToApproval}
        />
      </>
    );
    const view = render(content());
    const control = button("Allow");
    control.focus();
    fireEvent.click(control);
    control.blur();
    const composer = screen.getByRole("textbox", { name: "Message" });
    composer.focus();
    composer.blur();
    view.rerender(content(true));
    expect(document.activeElement).toBe(document.body);
  });

  it("does not transfer focus to a different request's receipt", () => {
    const view = render(<ToolFallbackApproval approval={pendingApproval} />);
    button("Allow").focus();
    view.rerender(
      <ToolFallbackApproval
        approval={{ id: "another-request", approved: true }}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it("does not autofocus a historical receipt", () => {
    render(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, approved: true }}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it("respects a deliberate body exit while a decision is pending", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );
    const control = button("Allow");
    control.focus();
    fireEvent.click(control);
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, approved: true }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  const confirmationApproval = {
    ...pendingApproval,
    options: [{ id: "once", kind: "allow-once", confirm: true }],
  };

  it("keeps focus within the request when entering and leaving confirmation", () => {
    render(
      <ToolFallbackApproval
        approval={confirmationApproval}
        respondToApproval={vi.fn(async () => {})}
      />,
    );
    const allow = button("Allow");
    allow.focus();
    fireEvent.click(allow);
    expect(
      button("Confirm")
        .closest('[data-slot="tool-fallback-approval-confirm"]')
        ?.contains(document.activeElement),
    ).toBe(true);
    const back = button("Back");
    back.focus();
    fireEvent.click(back);
    expect(
      button("Allow")
        .closest('[data-slot="tool-fallback-approval"]')
        ?.contains(document.activeElement),
    ).toBe(true);
  });

  it("does not reclaim focus after leaving confirmation for the body", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallbackApproval
        approval={confirmationApproval}
        respondToApproval={respondToApproval}
      />,
    );
    const allow = button("Allow");
    allow.focus();
    fireEvent.click(allow);
    (document.activeElement as HTMLElement).blur();
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...confirmationApproval, approved: true }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it("keeps pending confirmation focus until its receipt arrives", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallbackApproval
        approval={confirmationApproval}
        respondToApproval={respondToApproval}
      />,
    );
    fireEvent.click(button("Allow"));
    const confirm = button("Confirm");
    confirm.focus();
    fireEvent.click(confirm);
    expect(button("Allow").disabled).toBe(true);
    expect(
      button("Allow")
        .closest('[data-slot="tool-fallback-approval"]')
        ?.contains(document.activeElement),
    ).toBe(true);
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...confirmationApproval, approved: true }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(document.activeElement).toBe(receipt());
  });

  it("records the option a gate was allowed with, without controls", () => {
    renderTool({
      status: { type: "complete" },
      approval: {
        id: "req_1",
        approved: true,
        optionId: "always",
        options: [
          { id: "once", kind: "allow-once" },
          { id: "always", kind: "allow-always" },
        ],
      },
    });
    fireEvent.click(screen.getByText("test-tool"));

    expect(receipt()?.getAttribute("data-outcome")).toBe("allowed");
    expect(receipt()?.textContent).toContain("Allowed");
    expect(receipt()?.textContent).toContain("· Always allow");
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
  });

  it("records a denial with the note that came with it", () => {
    renderTool({
      status: { type: "incomplete", reason: "error" },
      approval: { id: "req_1", approved: false, text: "Not on production" },
    });
    fireEvent.click(screen.getByText("test-tool"));

    expect(receipt()?.getAttribute("data-outcome")).toBe("refused");
    expect(receipt()?.textContent).toContain("Denied");
    expect(receipt()?.textContent).toContain("Not on production");
  });

  it("records the answer to a select question beside its prompt", () => {
    render(
      <ToolFallbackApproval
        approval={{
          id: "req_1",
          prompt: "Which environment?",
          display: "select",
          approved: true,
          optionId: "staging",
          options: [
            { id: "staging", kind: "_staging", label: "Staging" },
            { id: "production", kind: "_production", label: "Production" },
          ],
        }}
      />,
    );

    expect(receipt()?.textContent).toContain("Which environment?");
    expect(receipt()?.textContent).toContain("Answered");
    expect(receipt()?.textContent).toContain("· Staging");
  });

  it("records a free-form answer and a dismissal as answers, not decisions", () => {
    const view = render(
      <ToolFallbackApproval
        approval={{
          id: "req_1",
          display: "text",
          approved: true,
          text: "Use the staging bucket",
        }}
      />,
    );
    expect(receipt()?.textContent).toContain("Answered");
    expect(receipt()?.textContent).toContain("Use the staging bucket");

    view.rerender(
      <ToolFallbackApproval
        approval={{
          id: "req_1",
          display: "text",
          dismissible: true,
          approved: false,
        }}
      />,
    );
    expect(receipt()?.textContent).toContain("Dismissed");
  });

  it("records a request that closed without a decision", () => {
    const view = render(
      <ToolFallbackApproval
        approval={{ id: "req_1", resolution: "expired" }}
      />,
    );
    expect(receipt()?.getAttribute("data-outcome")).toBe("closed");
    expect(receipt()?.textContent).toContain("Expired before a decision");

    view.rerender(
      <ToolFallbackApproval
        approval={{ id: "req_1", resolution: "cancelled" }}
      />,
    );
    expect(receipt()?.textContent).toContain("Cancelled before a decision");
  });

  it("says when a policy decided instead of the user", () => {
    render(
      <ToolFallbackApproval
        approval={{ id: "req_1", approved: true, isAutomatic: true }}
      />,
    );

    expect(receipt()?.textContent).toContain("Allowed automatically");
  });
});

describe("ToolFallbackApproval", () => {
  it("reports a synchronous refusal and keeps the controls actionable", async () => {
    let refuses = true;
    const respondToApproval = vi.fn((): Promise<void> => {
      if (refuses) throw new Error("response cannot be mapped");
      return Promise.resolve();
    });

    render(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );

    fireEvent.click(button("Allow"));

    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: true });
    await screen.findByRole("alert");
    expect(screen.getByRole("alert").textContent).toBe(
      "response cannot be mapped",
    );
    expect(button("Allow").disabled).toBe(false);
    expect(button("Deny").disabled).toBe(false);

    refuses = false;
    fireEvent.click(button("Deny"));

    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
    expect(button("Allow").disabled).toBe(true);
    expect(button("Deny").disabled).toBe(true);
  });

  it("reports a rejection raised after the response was enqueued", async () => {
    const respondToApproval = vi.fn(
      () => new Promise<void>((_, reject) => reject(new Error("gate expired"))),
    );

    render(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );

    fireEvent.click(button("Allow"));
    expect(button("Allow").disabled).toBe(true);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("gate expired");
    });
    expect(button("Allow").disabled).toBe(false);
  });

  it("renders the request's prompt", () => {
    render(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, prompt: "Delete the release branch?" }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText("Delete the release branch?")).toBeTruthy();
  });

  it("preserves line breaks in the request's prompt", () => {
    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt:
            "Session cwd not found\nThe directory /tmp/project does not exist",
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(
      screen
        .getByText(/Session cwd not found/)
        .classList.contains("whitespace-pre-line"),
    ).toBe(true);
  });

  it("preserves line breaks in an option confirmation description", () => {
    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [
            {
              id: "red",
              kind: "_red",
              label: "Red",
              description: "First line\nSecond line",
              confirm: true,
            },
          ],
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    fireEvent.click(button("Red"));

    expect(
      screen.getByText(/First line/).classList.contains("whitespace-pre-line"),
    ).toBe(true);
  });

  it("preserves line breaks in an error reason", () => {
    render(
      <ToolFallback.Error
        status={{
          type: "incomplete",
          reason: "error",
          error: "First line\nSecond line",
        }}
      />,
    );

    expect(
      screen.getByText(/First line/).classList.contains("whitespace-pre-line"),
    ).toBe(true);
  });

  it("preserves line breaks in a rejected response's message", async () => {
    render(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={vi.fn(async () => {
          throw new Error("First line\nSecond line");
        })}
      />,
    );

    fireEvent.click(button("Allow"));

    await screen.findByRole("alert");
    expect(
      screen.getByRole("alert").classList.contains("whitespace-pre-line"),
    ).toBe(true);
  });

  it("answers a free-form request with text instead of a fabricated decision", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "text",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();

    fireEvent.change(
      screen.getByRole("textbox", { name: "Which environment?" }),
      {
        target: { value: "staging" },
      },
    );
    fireEvent.click(button("Send"));

    expect(respondToApproval).toHaveBeenCalledWith({ text: "staging" });
  });

  it("sends an empty answer to a text question as the answer it is", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Custom instructions?",
          display: "text",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(button("Send").disabled).toBe(false);
    fireEvent.click(button("Send"));

    expect(respondToApproval).toHaveBeenCalledWith({ text: "" });
  });

  it("dismisses a text question that accepts it without the typed draft", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "text",
          dismissible: true,
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
    fireEvent.change(
      screen.getByRole("textbox", { name: "Which environment?" }),
      { target: { value: "stag" } },
    );
    fireEvent.click(button("Dismiss"));

    expect(respondToApproval).toHaveBeenCalledTimes(1);
    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
    expect(button("Send").disabled).toBe(true);
  });

  it("dismisses a select question that accepts it beside its options", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
          dismissible: true,
          options: [
            { id: "0", kind: "_0", label: "Staging" },
            { id: "1", kind: "_1", label: "Production" },
          ],
        }}
        respondToApproval={respondToApproval}
      />,
    );

    const names = screen
      .getAllByRole("button")
      .map((element) => element.textContent);
    expect(names).toEqual(["Staging", "Production", "Dismiss"]);
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();

    fireEvent.click(button("Dismiss"));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
  });

  it("places one dismissal beside Send when a select question also takes text", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
          allowFreeform: true,
          dismissible: true,
          options: [{ id: "0", kind: "_0", label: "Staging" }],
        }}
        respondToApproval={respondToApproval}
      />,
    );

    const names = screen
      .getAllByRole("button")
      .map((element) => element.textContent);
    expect(names).toEqual(["Staging", "Send", "Dismiss"]);
    expect(button("Dismiss").parentElement).toBe(button("Send").parentElement);

    fireEvent.click(button("Dismiss"));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
  });

  it("offers a dismissal on a select question that declares no options", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
          dismissible: true,
        }}
        respondToApproval={respondToApproval}
      />,
    );

    fireEvent.click(button("Dismiss"));

    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
  });

  it("keeps a decision's refusal as its only dismissal", () => {
    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Delete the release branch?",
          dismissible: true,
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(button("Allow")).toBeTruthy();
    expect(button("Deny")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });

  it("keeps the decision controls when a gate also takes a typed answer", () => {
    const respondToApproval = vi.fn(async () => {});

    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Delete the release branch?",
          display: "decision",
          allowFreeform: true,
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(button("Allow")).toBeTruthy();
    expect(button("Deny")).toBeTruthy();
    // A typed note must not be submittable on its own here: a bare answer
    // resolves as approved, which would authorize the call.
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();

    fireEvent.change(screen.getByRole("textbox", { name: "Note" }), {
      target: { value: "not this one" },
    });
    fireEvent.click(button("Deny"));

    expect(respondToApproval).toHaveBeenCalledWith({
      approved: false,
      text: "not this one",
    });
  });

  it("never fabricates a decision for a select request that declares no options", () => {
    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText("Which environment?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
  });

  it("does not add a refusal to a question that declares its own options", () => {
    render(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
          options: [
            { id: "staging", kind: "_staging", label: "Staging" },
            { id: "prod", kind: "_prod", label: "Production" },
          ],
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(button("Staging")).toBeTruthy();
    expect(button("Production")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
  });

  describe('display "questions"', () => {
    const answeredReceipt = () =>
      document.querySelector('[data-slot="tool-fallback-approval-receipt"]');
    const questions = [
      {
        id: "scope",
        header: "Scope",
        prompt: "Which files?",
        options: [
          { id: "src", label: "src" },
          { id: "tests", label: "tests" },
        ],
        multiple: true,
      },
      {
        id: "style",
        prompt: "Which style?",
        options: [
          { id: "terse", label: "Terse", description: "Short answers" },
          { id: "verbose", label: "Verbose" },
        ],
      },
      { id: "note", prompt: "Anything else?" },
    ];

    it("exposes the pending questionnaire and its receipt through the forwarded ref", () => {
      const ref = createRef<HTMLDivElement>();
      const approval = {
        ...pendingApproval,
        display: "questions" as const,
        questions,
      };
      const respondToApproval = vi.fn(async () => {});
      const view = render(
        <ToolFallbackApproval
          ref={ref}
          approval={approval}
          respondToApproval={respondToApproval}
        />,
      );
      expect(ref.current).toBe(
        document.querySelector('[data-slot="tool-fallback-approval"]'),
      );

      view.rerender(
        <ToolFallbackApproval
          ref={ref}
          approval={{ ...approval, approved: true }}
          respondToApproval={respondToApproval}
        />,
      );
      expect(ref.current).toBe(answeredReceipt());
    });

    it.each(["Send", "Dismiss"])(
      "keeps keyboard focus while a questionnaire's %s response settles",
      (action) => {
        const approval = {
          ...pendingApproval,
          display: "questions" as const,
          dismissible: true,
          questions: [{ id: "note", prompt: "Anything else?" }],
        };
        const respondToApproval = vi.fn(async () => {});
        const view = render(
          <ToolFallbackApproval
            approval={approval}
            respondToApproval={respondToApproval}
          />,
        );
        fireEvent.change(
          screen.getByRole("textbox", { name: "Anything else?" }),
          { target: { value: "keep it short" } },
        );
        const control = button(action);
        control.focus();
        fireEvent.click(control);
        expect(control.disabled).toBe(true);
        control.blur();
        expect(
          control
            .closest('[data-slot="tool-fallback-approval"]')
            ?.contains(document.activeElement),
        ).toBe(true);

        view.rerender(
          <ToolFallbackApproval
            approval={{ ...approval, approved: action === "Send" }}
            respondToApproval={respondToApproval}
          />,
        );
        expect(document.activeElement).toBe(answeredReceipt());
      },
    );

    it("sends every question's answer once each is answered, without an allow or deny path", async () => {
      const respondToApproval = vi.fn(async () => {});
      render(
        <ToolFallbackApproval
          approval={{ ...pendingApproval, display: "questions", questions }}
          respondToApproval={respondToApproval}
        />,
      );

      expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Deny" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
      expect(button("Send").disabled).toBe(true);

      fireEvent.click(button("src"));
      fireEvent.click(button("tests"));
      expect(button("src").getAttribute("aria-pressed")).toBe("true");
      expect(button("tests").getAttribute("aria-pressed")).toBe("true");

      fireEvent.click(screen.getByRole("button", { name: /Terse/ }));
      fireEvent.click(button("Verbose"));
      expect(
        screen
          .getByRole("button", { name: /Terse/ })
          .getAttribute("aria-pressed"),
      ).toBe("false");
      expect(button("Send").disabled).toBe(true);

      fireEvent.change(
        screen.getByRole("textbox", { name: "Anything else?" }),
        {
          target: { value: "keep it short" },
        },
      );
      expect(button("Send").disabled).toBe(false);

      fireEvent.click(button("Send"));
      await waitFor(() =>
        expect(respondToApproval).toHaveBeenCalledWith({
          answers: {
            scope: { optionIds: ["src", "tests"] },
            style: { optionIds: ["verbose"] },
            note: { text: "keep it short" },
          },
        }),
      );
    });

    it("answers questions whose ids name object prototype keys", async () => {
      const respondToApproval = vi.fn(async (_response: unknown) => {});
      render(
        <ToolFallbackApproval
          approval={{
            ...pendingApproval,
            display: "questions",
            questions: [
              {
                id: "constructor",
                prompt: "Pick one",
                options: [{ id: "a", label: "A" }],
              },
              { id: "__proto__", prompt: "Say more" },
            ],
          }}
          respondToApproval={respondToApproval}
        />,
      );

      fireEvent.click(button("A"));
      fireEvent.change(screen.getByRole("textbox", { name: "Say more" }), {
        target: { value: "ok" },
      });
      fireEvent.click(button("Send"));
      await waitFor(() => expect(respondToApproval).toHaveBeenCalled());
      const { answers } = respondToApproval.mock.calls[0]![0] as {
        answers: Record<string, unknown>;
      };
      expect(Object.hasOwn(answers, "constructor")).toBe(true);
      expect(Object.hasOwn(answers, "__proto__")).toBe(true);
      expect(answers["constructor"]).toEqual({ optionIds: ["a"] });
      expect(
        Object.getOwnPropertyDescriptor(answers, "__proto__")?.value,
      ).toEqual({ text: "ok" });
    });

    it("renders a pending questionnaire and its settled answers through the tool fallback", () => {
      const view = renderTool({
        approval: { ...pendingApproval, display: "questions", questions },
        respondToApproval: vi.fn(async () => {}),
      });
      expect(button("Send")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();

      view.unmount();
      renderTool({
        approval: {
          ...pendingApproval,
          display: "questions",
          questions,
          approved: true,
          answers: {
            scope: { optionIds: ["tests"] },
            style: { optionIds: ["verbose"] },
            note: { text: "ok" },
          },
        },
      });
      expect(answeredReceipt()?.textContent).toContain("Scope · tests");
      expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    });

    it("offers a dismissal only when the request is dismissible", async () => {
      const respondToApproval = vi.fn(async () => {});
      render(
        <ToolFallbackApproval
          approval={{
            ...pendingApproval,
            display: "questions",
            dismissible: true,
            questions,
          }}
          respondToApproval={respondToApproval}
        />,
      );

      fireEvent.click(button("Dismiss"));
      await waitFor(() =>
        expect(respondToApproval).toHaveBeenCalledWith({ approved: false }),
      );
    });

    it("reopens the controls with the error when the host rejects the answers", async () => {
      render(
        <ToolFallbackApproval
          approval={{
            ...pendingApproval,
            display: "questions",
            questions: [{ id: "note", prompt: "Anything else?" }],
          }}
          respondToApproval={vi.fn(async () => {
            throw new Error("Stale request");
          })}
        />,
      );

      fireEvent.change(
        screen.getByRole("textbox", { name: "Anything else?" }),
        {
          target: { value: "no" },
        },
      );
      fireEvent.click(button("Send"));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Stale request",
      );
      expect(button("Send").disabled).toBe(false);
    });

    it("records each answer under its question once answered", () => {
      render(
        <ToolFallbackApproval
          approval={{
            ...pendingApproval,
            display: "questions",
            questions,
            approved: true,
            answers: {
              scope: { optionIds: ["src", "tests"] },
              style: { optionIds: ["terse"] },
              note: { text: "keep it short" },
            },
          }}
        />,
      );

      expect(answeredReceipt()?.textContent).toContain("Answered");
      expect(answeredReceipt()?.textContent).toContain("Scope · src, tests");
      expect(answeredReceipt()?.textContent).toContain("Which style? · Terse");
      expect(answeredReceipt()?.textContent).toContain(
        "Anything else? · keep it short",
      );
    });
  });
});

describe("approval request state", () => {
  it("preserves questionnaire answers for the same request and resets them for a new request", () => {
    const approval = {
      ...pendingApproval,
      display: "questions" as const,
      questions: [
        {
          id: "scope",
          prompt: "Scope",
          options: [{ id: "src", label: "src" }],
        },
        { id: "note", prompt: "Notes" },
      ],
    };
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallbackApproval
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    fireEvent.click(button("src"));
    fireEvent.change(screen.getByRole("textbox", { name: "Notes" }), {
      target: { value: "first request" },
    });

    view.rerender(
      <ToolFallbackApproval
        approval={{ ...approval, prompt: "Updated prompt" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(button("src").getAttribute("aria-pressed")).toBe("true");
    expect(
      (screen.getByRole("textbox", { name: "Notes" }) as HTMLTextAreaElement)
        .value,
    ).toBe("first request");
    expect(button("Send").disabled).toBe(false);

    view.rerender(
      <ToolFallbackApproval
        approval={{ ...approval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(button("src").getAttribute("aria-pressed")).toBe("false");
    expect(
      (screen.getByRole("textbox", { name: "Notes" }) as HTMLTextAreaElement)
        .value,
    ).toBe("");
    expect(button("Send").disabled).toBe(true);
    expect(respondToApproval).not.toHaveBeenCalled();
  });

  const confirmationApproval = {
    ...pendingApproval,
    options: [{ id: "once", kind: "allow-once", confirm: true }],
  };

  it("starts a new approval without carrying over the previous submission lock", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = renderTool({ approval: pendingApproval, respondToApproval });
    fireEvent.click(button("Allow"));
    expect(button("Allow").disabled).toBe(true);
    view.rerender(
      <ToolFallback
        type="tool-call"
        toolCallId="call-1"
        toolName="test-tool"
        args={{}}
        argsText="{}"
        status={{ type: "requires-action", reason: "tool-calls" }}
        approval={{ id: "next-request" }}
        addResult={vi.fn()}
        resume={vi.fn()}
        respondToApproval={respondToApproval}
      />,
    );
    expect(button("Allow").disabled).toBe(false);
    expect(button("Deny").disabled).toBe(false);
  });

  it("starts a new directly rendered approval without the previous lock", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallback.Approval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );
    fireEvent.click(button("Allow"));
    expect(button("Allow").disabled).toBe(true);

    view.rerender(
      <ToolFallback.Approval
        approval={{ id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(button("Allow").disabled).toBe(false);
    expect(button("Deny").disabled).toBe(false);
    fireEvent.click(button("Deny"));
    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
    expect(respondToApproval).toHaveBeenCalledTimes(2);
  });

  it("clears the previous request's draft and error", async () => {
    const approval = {
      ...pendingApproval,
      display: "text" as const,
      prompt: "Which environment?",
    };
    const respondToApproval = vi.fn(async () => {
      throw new Error("Environment unavailable");
    });
    const view = render(
      <ToolFallbackApproval
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "staging" },
    });
    view.rerender(
      <ToolFallbackApproval
        approval={{ ...approval, prompt: "Choose an environment" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
      "staging",
    );
    fireEvent.click(button("Send"));
    await screen.findByRole("alert");

    view.rerender(
      <ToolFallbackApproval
        approval={{ ...approval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );

    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Send").disabled).toBe(false);
  });

  it("leaves confirmation when a different request arrives", () => {
    const respondToApproval = vi.fn(async () => {});
    const view = render(
      <ToolFallbackApproval
        approval={confirmationApproval}
        respondToApproval={respondToApproval}
      />,
    );
    fireEvent.click(button("Allow"));
    expect(button("Confirm")).toBeTruthy();

    view.rerender(
      <ToolFallbackApproval
        approval={{ ...confirmationApproval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(screen.queryByRole("button", { name: "Confirm" })).toBeNull();
    expect(button("Allow").disabled).toBe(false);
    expect(respondToApproval).not.toHaveBeenCalled();
  });

  it("ignores an earlier request's rejection while the next is pending", async () => {
    let rejectPrevious!: (error: Error) => void;
    const previousResponse = new Promise<void>((_, reject) => {
      rejectPrevious = reject;
    });
    const nextResponse = vi.fn(() => new Promise<void>(() => {}));
    const view = render(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={() => previousResponse}
      />,
    );
    fireEvent.click(button("Allow"));

    view.rerender(
      <ToolFallbackApproval
        approval={{ id: "next-request" }}
        respondToApproval={nextResponse}
      />,
    );
    expect(button("Allow").disabled).toBe(false);
    fireEvent.click(button("Allow"));
    expect(nextResponse).toHaveBeenCalledTimes(1);

    await act(async () =>
      rejectPrevious(new Error("Previous request expired")),
    );

    expect(button("Allow").disabled).toBe(true);
    expect(button("Deny").disabled).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
