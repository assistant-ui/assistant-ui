import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  ReadonlyThreadProvider,
  type ToolCallMessagePartProps,
} from "@assistant-ui/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ announce: vi.fn() }));

vi.mock("react-native", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-native")>();

  return {
    ...actual,
    AccessibilityInfo: {
      ...actual.AccessibilityInfo,
      announceForAccessibility: h.announce,
    },
  };
});

vi.mock("uniwind", async (importOriginal) => ({
  ...(await importOriginal<typeof import("uniwind")>()),
  withUniwind: (Component: unknown) => Component,
}));

import { ToolFallback, ToolFallbackApproval } from "./tool-fallback";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const pendingApproval = { id: "req_1" };

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

const show = async (element: ReactElement) => {
  await act(async () => root.render(element));
};

const renderTool = (props: Partial<ToolCallMessagePartProps> = {}) =>
  show(
    <ToolFallback
      {...({
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "search",
        args: {},
        argsText: '{"query":"docs"}',
        status: { type: "requires-action", reason: "interrupt" },
        addResult: vi.fn(),
        resume: vi.fn(),
        respondToApproval: vi.fn(async () => {}),
        ...props,
      } as ToolCallMessagePartProps)}
    />,
  );

const button = (name: string) =>
  container.querySelector<HTMLElement>(`[role="button"][aria-label="${name}"]`);

const buttonNames = () =>
  [...container.querySelectorAll('[role="button"]')].map((element) =>
    element.getAttribute("aria-label"),
  );

const isDisabled = (name: string) =>
  button(name)?.getAttribute("aria-disabled") === "true";

const press = async (name: string) => {
  const target = button(name);
  if (!target) throw new Error(`no ${name} button`);
  await act(async () => target.click());
};

const type = async (name: string, value: string) => {
  const input = container.querySelector<HTMLTextAreaElement>(
    `textarea[aria-label="${name}"]`,
  );
  if (!input) throw new Error(`no ${name} field`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)));

describe("ToolFallback", () => {
  it("shows a queued reply and its answer only while delivery is pending", async () => {
    await renderTool({
      status: { type: "complete" },
      result: "approved",
      responseDeliveryStatus: "queued",
    });
    expect(container.textContent).toContain(
      "Reply to search queued, not sent yet",
    );
    expect(container.textContent).toContain("approved");

    await renderTool({ status: { type: "complete" }, result: "approved" });
    expect(container.textContent).not.toContain(
      "Reply to search queued, not sent yet",
    );
    expect(container.textContent).not.toContain("approved");
  });

  it.each([
    [{ type: "running" }, "Running search…"],
    [{ type: "complete" }, "Used search"],
    [{ type: "requires-action", reason: "tool-calls" }, "Waiting on search"],
    [{ type: "incomplete", reason: "cancelled" }, "Cancelled search"],
    [{ type: "incomplete", reason: "error" }, "Interrupted search"],
    [{ type: "incomplete", reason: "length" }, "Interrupted search"],
  ] as const)("labels the %o outcome", async (status, label) => {
    await renderTool({ status });

    expect(container.textContent).toContain(label);
  });

  it("labels a call whose result is an error as failed", async () => {
    await renderTool({
      status: { type: "complete" },
      result: "Error: connect ECONNREFUSED",
      isError: true,
    });

    expect(container.textContent).toBe("Failed search");
  });

  it("labels an incomplete call as failed when its result is an error", async () => {
    await renderTool({
      status: { type: "incomplete", reason: "error" },
      result: "Error: connect ECONNREFUSED",
      isError: true,
    });

    expect(container.textContent).toBe("Failed search");
  });

  it("renders the reason an incomplete call carries", async () => {
    await renderTool({
      status: { type: "incomplete", reason: "cancelled", error: "stopped" },
    });
    expect(container.textContent).toBe(
      "Cancelled searchCancelled reason:stopped",
    );

    await renderTool({
      status: {
        type: "incomplete",
        reason: "error",
        error: new Error("connection lost"),
      },
    });
    expect(container.textContent).toBe(
      "Interrupted searchError:Error: connection lost",
    );
  });

  it("renders no reason for an empty error", async () => {
    await renderTool({
      status: { type: "incomplete", reason: "error", error: "" },
    });

    expect(container.textContent).toBe("Interrupted search");
  });

  it("shows the arguments while a decision is pending and a receipt once it resolves", async () => {
    await renderTool({ approval: pendingApproval });
    expect(container.textContent).toContain('{"query":"docs"}');
    expect(buttonNames()).toEqual(["Allow", "Deny"]);

    await renderTool({ approval: { ...pendingApproval, approved: true } });
    expect(container.textContent).toBe("Waiting on searchAllowed");

    await renderTool({
      approval: { ...pendingApproval, resolution: "expired" },
    });
    expect(buttonNames()).toEqual([]);
    expect(container.textContent).toContain("Expired before a decision");
  });

  it("keeps the receipt of a settled approval after the call completes", async () => {
    await renderTool({
      status: { type: "complete" },
      approval: {
        id: "req_1",
        approved: true,
        optionId: "always",
        options: [{ id: "always", kind: "allow-always" }],
      },
    });
    expect(container.textContent).toBe("Used searchAllowed · Always allow");

    await renderTool({
      status: { type: "incomplete", reason: "error" },
      approval: { id: "req_1", approved: false, text: "Not on production" },
    });
    expect(container.textContent).toContain("Denied");
    expect(container.textContent).toContain("Not on production");
  });

  it("records answers to questions as answers, not decisions", async () => {
    await renderTool({
      status: { type: "complete" },
      approval: {
        id: "req_1",
        prompt: "Which environment?",
        display: "select",
        approved: true,
        optionId: "staging",
        options: [{ id: "staging", kind: "_staging", label: "Staging" }],
      },
    });
    expect(container.textContent).toBe(
      "Used searchWhich environment?Answered · Staging",
    );

    await renderTool({
      status: { type: "complete" },
      approval: {
        id: "req_1",
        display: "text",
        dismissible: true,
        approved: false,
      },
    });
    expect(container.textContent).toBe("Used searchDismissed");
  });

  it("does not offer a fabricated result for an unprojected interrupt", async () => {
    await renderTool();

    expect(buttonNames()).toEqual([]);
  });

  it("shows the prompt without controls when the thread cannot answer", async () => {
    await show(
      <ReadonlyThreadProvider messages={[]}>
        <ToolFallback
          {...({
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: {},
            argsText: '{"query":"docs"}',
            status: { type: "requires-action", reason: "interrupt" },
            approval: {
              id: "approval-1",
              prompt: "Deploy to production?",
              options: [
                { id: "once", kind: "allow-once" },
                { id: "reject", kind: "reject-once" },
              ],
            },
            addResult: vi.fn(),
            resume: vi.fn(),
            respondToApproval: vi.fn(async () => {}),
          } as ToolCallMessagePartProps)}
        />
      </ReadonlyThreadProvider>,
    );

    expect(container.textContent).toContain("Deploy to production?");
    expect(buttonNames()).toEqual([]);
  });

  it("renders no approval view for an interrupt without a prompt when the thread cannot answer", async () => {
    await show(
      <ReadonlyThreadProvider messages={[]}>
        <ToolFallback
          {...({
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: {},
            argsText: '{"query":"docs"}',
            status: { type: "requires-action", reason: "interrupt" },
            interrupt: { type: "human", payload: {} },
            addResult: vi.fn(),
            resume: vi.fn(),
            respondToApproval: vi.fn(async () => {}),
          } as ToolCallMessagePartProps)}
        />
      </ReadonlyThreadProvider>,
    );

    expect(container.querySelector(".aui-tool-fallback-approval")).toBeNull();
    expect(buttonNames()).toEqual([]);
  });

  it("responds to a projected approval", async () => {
    const respondToApproval = vi.fn(async () => {});
    await renderTool({ approval: pendingApproval, respondToApproval });

    await press("Allow");

    expect(respondToApproval).toHaveBeenCalledWith({ approved: true });
  });

  it("resumes a part-level interrupt", async () => {
    const resume = vi.fn();
    await renderTool({ interrupt: { type: "human", payload: {} }, resume });

    await press("Deny");

    expect(resume).toHaveBeenCalledWith({ approved: false });
  });

  it("accepts another interrupt after the run resumes", async () => {
    const resume = vi.fn();
    await renderTool({ interrupt: { type: "human", payload: {} }, resume });
    await press("Allow");
    expect(isDisabled("Allow")).toBe(true);

    await renderTool({ status: { type: "running" }, resume });
    expect(buttonNames()).toEqual([]);
    await renderTool({ interrupt: { type: "human", payload: {} }, resume });
    expect(isDisabled("Deny")).toBe(false);
    await press("Deny");

    expect(resume.mock.calls).toEqual([
      [{ approved: true }],
      [{ approved: false }],
    ]);
  });

  it("keeps the addResult fallback for tool-call actions", async () => {
    const addResult = vi.fn();
    await renderTool({
      status: { type: "requires-action", reason: "tool-calls" },
      addResult,
    });

    await press("Allow");

    expect(addResult).toHaveBeenCalledWith("Approved by user");
  });
});

describe("ToolFallbackApproval", () => {
  it("renders declared options with their labels, allow kinds first", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [
            { id: "deny", kind: "reject-once" },
            { id: "red", kind: "_red", label: "Red" },
            {
              id: "session",
              kind: "allow-always",
              label: "Allow this session",
            },
            { id: "once", kind: "allow-once" },
          ],
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(buttonNames()).toEqual([
      "Allow this session",
      "Allow",
      "Red",
      "Deny",
    ]);

    await press("Allow this session");

    expect(respondToApproval).toHaveBeenCalledExactlyOnceWith({
      optionId: "session",
    });
  });

  it("answers a custom-kind option as approved", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [{ id: "escalate", kind: "_escalate" }],
        }}
        respondToApproval={respondToApproval}
      />,
    );

    await press("escalate");

    expect(respondToApproval).toHaveBeenCalledWith({
      optionId: "escalate",
      approved: true,
    });
  });

  it("keeps a refusal path when the declared options offer none", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [
            { id: "once", kind: "allow-once" },
            { id: "always", kind: "allow-always" },
          ],
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(buttonNames()).toEqual(["Allow", "Always allow", "Deny"]);

    await press("Deny");

    expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
  });

  it("renders a declared persistent refusal instead of adding one", async () => {
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [
            { id: "once", kind: "allow-once" },
            { id: "never", kind: "reject-always" },
          ],
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(buttonNames()).toEqual(["Allow", "Always deny"]);
  });

  it("confirms an option with its grants before it resolves", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          options: [
            { id: "once", kind: "allow-once" },
            {
              id: "always",
              kind: "allow-always",
              confirm: true,
              grants: ["npm test *"],
            },
            { id: "deny", kind: "reject-once" },
          ],
        }}
        respondToApproval={respondToApproval}
        argsText='{"command":"npm test"}'
      />,
    );

    await press("Always allow");
    expect(respondToApproval).not.toHaveBeenCalled();
    expect(container.textContent).toContain('{"command":"npm test"}');
    expect(container.textContent).toContain("Always allow?");
    expect(container.textContent).toContain("npm test *");

    await press("Back");
    expect(buttonNames()).toEqual(["Allow", "Always allow", "Deny"]);

    await press("Always allow");
    await press("Confirm");

    expect(respondToApproval).toHaveBeenCalledExactlyOnceWith({
      optionId: "always",
    });
  });

  it("answers a free-form question with text instead of a fabricated decision", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "text",
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(buttonNames()).toEqual(["Send"]);

    await type("Which environment?", "staging");
    await press("Send");

    expect(respondToApproval).toHaveBeenCalledWith({ text: "staging" });
  });

  it("sends an empty answer to a text question as the answer it is", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{ ...pendingApproval, prompt: "Notes?", display: "text" }}
        respondToApproval={respondToApproval}
      />,
    );

    await press("Send");

    expect(respondToApproval).toHaveBeenCalledWith({ text: "" });
  });

  it("dismisses a text question that accepts it without the typed draft", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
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

    expect(buttonNames()).toEqual(["Send", "Dismiss"]);

    await type("Which environment?", "stag");
    await press("Dismiss");

    expect(respondToApproval).toHaveBeenCalledExactlyOnceWith({
      approved: false,
    });
    expect(isDisabled("Send")).toBe(true);
  });

  it("offers only the declared answers and the dismissal on a select question", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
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

    expect(buttonNames()).toEqual(["Staging", "Production", "Dismiss"]);

    await press("Production");

    expect(respondToApproval).toHaveBeenCalledWith({
      optionId: "1",
      approved: true,
    });
  });

  it("never fabricates a decision for a select question that declares no options", async () => {
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Which environment?",
          display: "select",
        }}
        respondToApproval={vi.fn(async () => {})}
      />,
    );

    expect(container.textContent).toBe("Which environment?");
    expect(buttonNames()).toEqual([]);
  });

  it("sends a typed note with a decision that accepts one", async () => {
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={{
          ...pendingApproval,
          prompt: "Delete the release branch?",
          allowFreeform: true,
        }}
        respondToApproval={respondToApproval}
      />,
    );

    expect(buttonNames()).toEqual(["Allow", "Deny"]);

    await type("Note", "not this one");
    await press("Deny");

    expect(respondToApproval).toHaveBeenCalledWith({
      approved: false,
      text: "not this one",
    });
  });

  it("holds the controls while a response is in flight", async () => {
    const respondToApproval = vi.fn(() => new Promise<void>(() => {}));
    await show(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );

    await press("Allow");
    await press("Allow");
    await press("Deny");

    expect(respondToApproval).toHaveBeenCalledTimes(1);
    expect(isDisabled("Allow")).toBe(true);
    expect(isDisabled("Deny")).toBe(true);
  });

  it("reports a rejected response and reopens the controls", async () => {
    const respondToApproval = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("gate expired"))
      .mockResolvedValue();
    await show(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={respondToApproval}
      />,
    );

    await press("Allow");
    await settle();

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "gate expired",
    );
    expect(h.announce).toHaveBeenCalledExactlyOnceWith("gate expired");
    expect(isDisabled("Allow")).toBe(false);

    await press("Deny");

    expect(respondToApproval).toHaveBeenLastCalledWith({ approved: false });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  describe('display "questions"', () => {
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
      { id: "note", prompt: "Anything else?" },
    ];

    it("sends every question's answer once each is answered, without an allow or deny path", async () => {
      const respondToApproval = vi.fn(async () => {});
      await show(
        <ToolFallbackApproval
          approval={{ ...pendingApproval, display: "questions", questions }}
          respondToApproval={respondToApproval}
        />,
      );

      expect(buttonNames()).toEqual(["src", "tests", "Send"]);
      expect(isDisabled("Send")).toBe(true);

      await press("src");
      await press("tests");
      expect(button("src")?.getAttribute("aria-pressed")).toBe("true");
      expect(isDisabled("Send")).toBe(true);
      await type("Anything else?", "keep it short");
      expect(isDisabled("Send")).toBe(false);

      await press("Send");
      await settle();
      expect(respondToApproval).toHaveBeenCalledWith({
        answers: {
          scope: { optionIds: ["src", "tests"] },
          note: { text: "keep it short" },
        },
      });
    });

    it("renders a pending questionnaire and its settled answers through the tool fallback", async () => {
      await renderTool({
        status: { type: "requires-action", reason: "interrupt" },
        approval: { ...pendingApproval, display: "questions", questions },
      } as never);
      expect(buttonNames()).toContain("Send");
      expect(buttonNames()).not.toContain("Allow");

      await renderTool({
        status: { type: "complete" },
        approval: {
          ...pendingApproval,
          display: "questions",
          questions,
          approved: true,
          answers: { scope: { optionIds: ["tests"] }, note: { text: "ok" } },
        },
      } as never);
      expect(container.textContent).toContain("Scope · tests");
      expect(buttonNames()).not.toContain("Send");
    });

    it("offers a dismissal only when the request is dismissible", async () => {
      const respondToApproval = vi.fn(async () => {});
      await show(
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

      await press("Dismiss");
      await settle();
      expect(respondToApproval).toHaveBeenCalledWith({ approved: false });
    });

    it("records each answer under its question once answered", async () => {
      await show(
        <ToolFallbackApproval
          approval={{
            ...pendingApproval,
            display: "questions",
            questions,
            approved: true,
            answers: {
              scope: { optionIds: ["src"] },
              note: { text: "keep it short" },
            },
          }}
        />,
      );

      expect(container.textContent).toContain("Answered");
      expect(container.textContent).toContain("Scope · src");
      expect(container.textContent).toContain("Anything else? · keep it short");
    });
  });
});

describe("approval request state", () => {
  it("preserves questionnaire answers for the same request and resets them for a new request", async () => {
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
    await show(
      <ToolFallbackApproval
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    await press("src");
    await type("Notes", "first request");

    await show(
      <ToolFallbackApproval
        approval={{ ...approval, prompt: "Updated prompt" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(button("src")?.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelector("textarea")?.value).toBe("first request");
    expect(isDisabled("Send")).toBe(false);

    await show(
      <ToolFallbackApproval
        approval={{ ...approval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(button("src")?.getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelector("textarea")?.value).toBe("");
    expect(isDisabled("Send")).toBe(true);
    expect(respondToApproval).not.toHaveBeenCalled();
  });

  it.each(["default", "composed"])(
    "clears the submission lock for a new request in the %s renderer",
    async (renderer) => {
      const respondToApproval = vi.fn(async () => {});
      const renderApproval = (id: string) =>
        renderer === "default"
          ? renderTool({ approval: { id }, respondToApproval })
          : show(
              <ToolFallbackApproval
                approval={{ id }}
                respondToApproval={respondToApproval}
              />,
            );

      await renderApproval("first-request");
      await press("Allow");
      expect(isDisabled("Allow")).toBe(true);
      await renderApproval("next-request");
      expect(isDisabled("Deny")).toBe(false);
      await press("Deny");

      expect(respondToApproval.mock.calls).toEqual([
        [{ approved: true }],
        [{ approved: false }],
      ]);
    },
  );

  it("preserves a same-request draft but clears the draft and error for a new request", async () => {
    const approval = {
      ...pendingApproval,
      display: "text" as const,
      prompt: "Which environment?",
    };
    const respondToApproval = vi.fn(async () => {
      throw new Error("Environment unavailable");
    });
    await show(
      <ToolFallbackApproval
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    await type("Which environment?", "staging");
    await show(
      <ToolFallbackApproval
        approval={{ ...approval, prompt: "Choose an environment" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(container.querySelector("textarea")?.value).toBe("staging");
    await press("Send");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Environment unavailable",
    );

    await show(
      <ToolFallbackApproval
        approval={{ ...approval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(container.querySelector("textarea")?.value).toBe("");
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(isDisabled("Send")).toBe(false);
  });

  it("leaves confirmation when a different request arrives", async () => {
    const approval = {
      ...pendingApproval,
      options: [{ id: "once", kind: "allow-once", confirm: true }],
    };
    const respondToApproval = vi.fn(async () => {});
    await show(
      <ToolFallbackApproval
        approval={approval}
        respondToApproval={respondToApproval}
      />,
    );
    await press("Allow");
    expect(buttonNames()).toEqual(["Confirm", "Back"]);

    await show(
      <ToolFallbackApproval
        approval={{ ...approval, id: "next-request" }}
        respondToApproval={respondToApproval}
      />,
    );
    expect(buttonNames()).toEqual(["Allow", "Deny"]);
    expect(respondToApproval).not.toHaveBeenCalled();
  });

  it("ignores an earlier request's rejection while the next is pending", async () => {
    let rejectPrevious!: (error: Error) => void;
    const previousResponse = new Promise<void>((_, reject) => {
      rejectPrevious = reject;
    });
    const nextResponse = vi.fn(() => new Promise<void>(() => {}));
    await show(
      <ToolFallbackApproval
        approval={pendingApproval}
        respondToApproval={() => previousResponse}
      />,
    );
    await press("Allow");

    await show(
      <ToolFallbackApproval
        approval={{ id: "next-request" }}
        respondToApproval={nextResponse}
      />,
    );
    expect(isDisabled("Allow")).toBe(false);
    await press("Allow");
    expect(nextResponse).toHaveBeenCalledTimes(1);
    await act(async () =>
      rejectPrevious(new Error("Previous request expired")),
    );

    expect(isDisabled("Allow")).toBe(true);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(h.announce).not.toHaveBeenCalled();
  });
});
