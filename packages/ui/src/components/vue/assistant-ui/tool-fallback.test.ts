import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { createApp, defineComponent, h, nextTick } from "vue";
import { AuiConfig } from "@assistant-ui/store/client";
import { RuntimeAdapter } from "@assistant-ui/core/store";
import type {
  ThreadMessageLike,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import {
  AssistantRuntimeImpl,
  ExternalStoreRuntimeCore,
} from "@assistant-ui/core/internal";
import { AuiProvider } from "@assistant-ui/vue";
import Thread from "./thread.vue";

// A tool call that has no result takes the status of its message, so the run
// status is set on the message, not on the part.
const mountToolFallback = (
  message: Pick<ThreadMessageLike, "status"> = {},
  part: Partial<ToolCallMessagePart> = {},
) => {
  const messages: ThreadMessageLike[] = [
    {
      role: "assistant",
      ...message,
      content: [
        {
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "computer_call",
          args: { kind: "click" },
          ...part,
        },
      ],
    },
  ];
  const core = new ExternalStoreRuntimeCore({
    messages,
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  const runtime = new AssistantRuntimeImpl(core);
  const app = createApp(
    defineComponent({
      setup: () => () =>
        h(
          AuiProvider,
          { config: AuiConfig({ threads: RuntimeAdapter(runtime) }) },
          { default: () => h(Thread) },
        ),
    }),
  );
  const el = document.body.appendChild(document.createElement("div"));
  app.mount(el);
  return { el, unmount: () => app.unmount() };
};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  document.body.replaceChildren();
});

it.each([
  { message: {}, part: {}, label: "Waiting on tool" },
  {
    message: {},
    part: { responseDeliveryStatus: "queued" as const },
    label: "Reply queued, not sent yet",
  },
  {
    message: { status: { type: "incomplete", reason: "error" } as const },
    part: {},
    label: "Interrupted tool",
  },
  {
    message: { status: { type: "incomplete", reason: "length" } as const },
    part: {},
    label: "Interrupted tool",
  },
  {
    message: { status: { type: "incomplete", reason: "error" } as const },
    part: { isError: true },
    label: "Failed tool",
  },
  {
    message: { status: { type: "incomplete", reason: "cancelled" } as const },
    part: {},
    label: "Cancelled tool",
  },
])(
  "renders the $label fallback for a $message message and a $part call",
  async ({ message, part, label }) => {
    const { el, unmount } = mountToolFallback(message, part);

    await vi.waitFor(async () => {
      await nextTick();
      expect(
        el.querySelector('[data-slot="aui_tool-fallback-trigger"]')
          ?.textContent,
      ).toContain(`${label}: computer_call`);
    });
    if (!("responseDeliveryStatus" in part)) {
      expect(el.textContent).not.toContain("Reply queued, not sent yet");
    }

    unmount();
  },
);

it("renders a completed tool call with isError as Failed tool with an error icon and result", async () => {
  const { el, unmount } = mountToolFallback(
    { status: { type: "complete", reason: "stop" } },
    { result: "Error: connect ECONNREFUSED", isError: true },
  );

  let trigger!: HTMLButtonElement;
  await vi.waitFor(async () => {
    await nextTick();
    trigger = el.querySelector<HTMLButtonElement>(
      '[data-slot="aui_tool-fallback-trigger"]',
    )!;
    expect(trigger?.textContent).toContain("Failed tool: computer_call");
  });

  const iconClass = trigger.querySelector("svg")?.getAttribute("class") ?? "";
  expect(iconClass).toContain("lucide-circle-x");
  expect(iconClass).not.toContain("lucide-check");

  trigger.click();
  await vi.waitFor(async () => {
    await nextTick();
    expect(
      el.querySelector('[data-slot="aui_tool-fallback-result"]')?.textContent,
    ).toContain("Error: connect ECONNREFUSED");
  });
  expect(el.querySelector('[data-slot="aui_tool-fallback-error"]')).toBeNull();

  unmount();
});

it("keeps a completed tool call without isError as Used tool with a check icon", async () => {
  const { el, unmount } = mountToolFallback(
    { status: { type: "complete", reason: "stop" } },
    { result: { ok: true } },
  );

  let trigger!: HTMLButtonElement;
  await vi.waitFor(async () => {
    await nextTick();
    trigger = el.querySelector<HTMLButtonElement>(
      '[data-slot="aui_tool-fallback-trigger"]',
    )!;
    expect(trigger?.textContent).toContain("Used tool: computer_call");
  });

  const iconClass = trigger.querySelector("svg")?.getAttribute("class") ?? "";
  expect(iconClass).toContain("lucide-check");
  expect(iconClass).not.toContain("lucide-circle-x");

  unmount();
});
