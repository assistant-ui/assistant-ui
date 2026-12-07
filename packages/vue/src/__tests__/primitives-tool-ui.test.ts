import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});
import { createApp, defineComponent, h, nextTick, type Component } from "vue";
import { flushTapSync } from "@assistant-ui/tap";
import { AuiConfig } from "@assistant-ui/store/client";
import { RuntimeAdapter } from "@assistant-ui/core/store";
import { resource } from "@assistant-ui/tap";
import { Tools, type Toolkit } from "@assistant-ui/core/react";
import type {
  ExternalStoreAdapter,
  ThreadMessageLike,
} from "@assistant-ui/core";
import {
  AssistantRuntimeImpl,
  ExternalStoreRuntimeCore,
} from "@assistant-ui/core/internal";
import { AuiProvider } from "../AuiProvider";
import { useAui } from "../useAui";
import { ThreadPrimitiveMessages } from "../primitives/ThreadPrimitiveMessages";
import {
  MessagePrimitiveParts,
  type ToolUIProps,
} from "../primitives/MessagePrimitiveParts";

type DemoMessage = {
  role: "user" | "assistant";
  content: ThreadMessageLike["content"];
  status?: { type: "running" } | undefined;
};

const createTestRuntime = () => {
  let messages: DemoMessage[] = [];
  const onAddToolResult = vi.fn();
  const onResumeToolCall = vi.fn();
  const onRespondToToolApproval = vi.fn();
  const makeAdapter = (): ExternalStoreAdapter<DemoMessage> => ({
    messages,
    isRunning: false,
    convertMessage: (message) => ({
      role: message.role,
      content: message.content,
      ...(message.status && { status: message.status }),
    }),
    onNew: async () => {},
    onAddToolResult,
    onResumeToolCall,
    onRespondToToolApproval,
  });
  const core = new ExternalStoreRuntimeCore(makeAdapter());
  const runtime = new AssistantRuntimeImpl(core);
  const append = (message: DemoMessage) => {
    messages = [...messages, message];
    core.setAdapter(makeAdapter());
  };
  const replace = (message: DemoMessage) => {
    messages = [message];
    core.setAdapter(makeAdapter());
  };
  return {
    runtime,
    append,
    replace,
    onAddToolResult,
    onResumeToolCall,
    onRespondToToolApproval,
  };
};

const mountChat = (
  runtime: AssistantRuntimeImpl,
  view: Component,
  config: Parameters<typeof AuiConfig>[0] = {},
) => {
  let client: any;
  const CaptureClient = defineComponent({
    setup() {
      client = useAui();
      return () => null;
    },
  });
  const app = createApp(
    defineComponent({
      setup: () => () =>
        h(
          AuiProvider,
          {
            config: AuiConfig({ threads: RuntimeAdapter(runtime), ...config }),
          },
          { default: () => [h(CaptureClient), h(view)] },
        ),
    }),
  );
  const el = document.createElement("div");
  app.mount(el);
  return { el, client: () => client, unmount: () => app.unmount() };
};

const toolCallMessage = (toolName: string): DemoMessage => ({
  role: "assistant",
  content: [
    {
      type: "tool-call",
      toolCallId: "call-1",
      toolName,
      args: { city: "sf" },
    },
  ],
});

const PartsWithToolSlot = defineComponent({
  setup: () => () =>
    h("li", null, [
      h(ThreadPrimitiveMessages, null, {
        default: () =>
          h(MessagePrimitiveParts, null, {
            "tool-call": () => h("span", { class: "slot" }, "[slot]"),
          }),
      }),
    ]),
});

describe("MessagePrimitiveParts tool UI registry", () => {
  it("renders a registered tool UI over the tool-call slot with the part prop and callbacks", async () => {
    const { runtime, append } = createTestRuntime();
    const { el, client, unmount } = mountChat(runtime, PartsWithToolSlot);

    const WeatherTool = defineComponent({
      props: ["tool"],
      setup: (props: { tool: ToolUIProps }) => () =>
        h(
          "span",
          { class: "ui" },
          [
            props.tool.part.toolName,
            (props.tool.part.args as { city?: string }).city,
            typeof props.tool.addResult,
            typeof props.tool.resume,
            typeof props.tool.respondToApproval,
          ].join(","),
        ),
    });

    flushTapSync(() => client().tools.setToolUI("weather", WeatherTool));
    flushTapSync(() => append(toolCallMessage("weather")));

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.ui")).not.toBeNull();
    });
    expect(el.querySelector("span.ui")!.textContent).toBe(
      "weather,sf,function,function,function",
    );
    expect(el.querySelector("span.slot")).toBeNull();

    unmount();
  });

  it("routes addResult, resume, and respondToApproval from the registered tool UI to the adapter callbacks", async () => {
    const {
      runtime,
      append,
      onAddToolResult,
      onResumeToolCall,
      onRespondToToolApproval,
    } = createTestRuntime();
    const { el, client, unmount } = mountChat(runtime, PartsWithToolSlot);

    const CallbackTool = defineComponent({
      props: ["tool"],
      setup: (props: { tool: ToolUIProps }) => () => [
        h(
          "button",
          { class: "add-result", onClick: () => props.tool.addResult("72F") },
          "add",
        ),
        h(
          "button",
          { class: "resume", onClick: () => props.tool.resume("continue") },
          "resume",
        ),
        h(
          "button",
          {
            class: "approve",
            onClick: () => props.tool.respondToApproval({ approved: true }),
          },
          "approve",
        ),
      ],
    });

    flushTapSync(() => client().tools.setToolUI("weather", CallbackTool));
    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: { city: "sf" },
            approval: { id: "approval-1" },
          },
        ],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("button.add-result")).not.toBeNull();
    });

    (el.querySelector("button.add-result") as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(onAddToolResult).toHaveBeenCalledTimes(1);
    });
    expect(onAddToolResult.mock.calls[0]![0]).toMatchObject({
      toolCallId: "call-1",
      toolName: "weather",
      result: "72F",
    });

    (el.querySelector("button.resume") as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(onResumeToolCall).toHaveBeenCalledTimes(1);
    });
    expect(onResumeToolCall.mock.calls[0]![0]).toMatchObject({
      toolCallId: "call-1",
      payload: "continue",
    });

    (el.querySelector("button.approve") as HTMLButtonElement).click();
    await vi.waitFor(() => {
      expect(onRespondToToolApproval).toHaveBeenCalledTimes(1);
    });
    expect(onRespondToToolApproval.mock.calls[0]![0]).toMatchObject({
      approvalId: "approval-1",
      approved: true,
    });

    unmount();
  });

  it("falls back to the tool-call slot without a matching registration and swaps live on register/unregister", async () => {
    const { runtime, append } = createTestRuntime();
    const { el, client, unmount } = mountChat(runtime, PartsWithToolSlot);

    flushTapSync(() => append(toolCallMessage("weather")));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.slot")).not.toBeNull();
    });

    const Ui = defineComponent({
      setup: () => () => h("span", { class: "ui" }, "ui"),
    });
    let dispose: () => void;
    flushTapSync(() => {
      dispose = client().tools.setToolUI("weather", Ui);
    });
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.ui")).not.toBeNull();
      expect(el.querySelector("span.slot")).toBeNull();
    });

    flushTapSync(() => dispose());
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.slot")).not.toBeNull();
      expect(el.querySelector("span.ui")).toBeNull();
    });

    unmount();
  });

  it("renders the MCP app for a ui:// tool call and skips unrelated message updates", async () => {
    const { runtime, append } = createTestRuntime();
    const render = vi.fn((tool: ToolUIProps) =>
      h("span", { class: "mcp" }, tool.part.toolName),
    );
    const Mcp = defineComponent({
      props: ["tool"],
      setup: (props: { tool: ToolUIProps }) => () => render(props.tool),
    });
    const McpApp = resource(function McpApp() {
      return {
        render: Mcp as never,
        renderText: { complete: "extra metadata" },
      };
    });
    const { el, unmount } = mountChat(runtime, PartsWithToolSlot, {
      tools: Tools({ mcpApp: McpApp() }),
    });

    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "show_chart",
            args: {},
            mcp: { app: { resourceUri: "ui://chart" } },
          },
        ],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.mcp")?.textContent).toBe("show_chart");
    });
    expect(el.querySelector("span.mcp")?.getAttribute("tool")).toBeNull();
    expect(el.querySelector("span.mcp")?.getAttribute("name")).toBeNull();
    expect(el.querySelector("span.slot")).toBeNull();

    const initialRenders = render.mock.calls.length;
    flushTapSync(() => append({ role: "user", content: "another message" }));
    await vi.waitFor(() =>
      expect(el.querySelector("p")?.textContent).toBe("another message"),
    );
    expect(render).toHaveBeenCalledTimes(initialRenders);

    unmount();
  });

  it("renders a registered data renderer for a data part", async () => {
    const { runtime, append } = createTestRuntime();
    const PartsWithDataSlot = defineComponent({
      setup: () => () =>
        h("li", null, [
          h(ThreadPrimitiveMessages, null, {
            default: () =>
              h(MessagePrimitiveParts, null, {
                data: () => h("span", { class: "slot" }, "[slot]"),
              }),
          }),
        ]),
    });
    const { el, client, unmount } = mountChat(runtime, PartsWithDataSlot);
    const Chart = defineComponent({
      props: ["data"],
      setup: (props: { data: { part: { data: { a: number } } } }) => () =>
        h("span", { class: "data" }, String(props.data.part.data.a)),
    });
    flushTapSync(() =>
      client().dataRenderers.setDataUI("chart", Chart as never),
    );
    flushTapSync(() =>
      append({
        role: "assistant",
        content: [{ type: "data", name: "chart", data: { a: 1 } }],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.data")?.textContent).toBe("1");
    });
    expect(el.querySelector("span.data")?.getAttribute("type")).toBeNull();
    expect(el.querySelector("span.data")?.getAttribute("name")).toBeNull();
    expect(el.querySelector("span.data")?.getAttribute("data")).toBeNull();
    expect(el.querySelector("span.slot")).toBeNull();

    unmount();
  });

  it("uses the fallback data renderer and keeps its payload isolated", async () => {
    const { runtime, append } = createTestRuntime();
    const PartsWithDataSlot = defineComponent({
      setup: () => () =>
        h("li", null, [
          h(ThreadPrimitiveMessages, null, {
            default: () => h(MessagePrimitiveParts),
          }),
        ]),
    });
    const { el, client, unmount } = mountChat(runtime, PartsWithDataSlot);
    const Fallback = defineComponent({
      props: ["data"],
      setup: (props: { data: { part: { data: { value: string } } } }) => () =>
        h("span", { class: "fallback" }, props.data.part.data.value),
    });
    flushTapSync(() =>
      client().dataRenderers.setFallbackDataUI(Fallback as never),
    );
    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          { type: "data", name: "unknown", data: { value: "fallback" } },
        ],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.fallback")?.textContent).toBe("fallback");
    });
    expect(el.querySelector("span.fallback")?.getAttribute("name")).toBeNull();
    expect(el.querySelector("span.fallback")?.getAttribute("data")).toBeNull();

    unmount();
  });

  it("uses the data slot when no renderer is registered", async () => {
    const { runtime, append } = createTestRuntime();
    const PartsWithDataSlot = defineComponent({
      setup: () => () =>
        h("li", null, [
          h(ThreadPrimitiveMessages, null, {
            default: () =>
              h(MessagePrimitiveParts, null, {
                data: () => h("span", { class: "slot" }, "[slot]"),
              }),
          }),
        ]),
    });
    const { el, unmount } = mountChat(runtime, PartsWithDataSlot);
    flushTapSync(() =>
      append({
        role: "assistant",
        content: [{ type: "data", name: "unknown", data: { value: "slot" } }],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.slot")?.textContent).toBe("[slot]");
    });

    unmount();
  });

  it("does not route registrations for other tool names", async () => {
    const { runtime, append } = createTestRuntime();
    const { el, client, unmount } = mountChat(runtime, PartsWithToolSlot);

    const Ui = defineComponent({
      setup: () => () => h("span", { class: "ui" }, "ui"),
    });
    flushTapSync(() => client().tools.setToolUI("search", Ui));
    flushTapSync(() => append(toolCallMessage("weather")));

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.slot")).not.toBeNull();
    });
    expect(el.querySelector("span.ui")).toBeNull();

    unmount();
  });

  it("uses the first registration when a tool name is registered twice", async () => {
    const { runtime, append } = createTestRuntime();
    const { el, client, unmount } = mountChat(runtime, PartsWithToolSlot);

    const First = defineComponent({
      setup: () => () => h("span", { class: "first" }, "first"),
    });
    const Second = defineComponent({
      setup: () => () => h("span", { class: "second" }, "second"),
    });
    flushTapSync(() => client().tools.setToolUI("weather", First));
    flushTapSync(() => client().tools.setToolUI("weather", Second));
    flushTapSync(() => append(toolCallMessage("weather")));

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.first")).not.toBeNull();
    });
    expect(el.querySelector("span.second")).toBeNull();

    unmount();
  });

  it("renders nothing for a react-element-valued renderText descriptor", async () => {
    const { runtime, replace } = createTestRuntime();
    const toolkit = {
      weather: {
        type: "frontend",
        description: "Looks up the weather.",
        parameters: { type: "object", properties: {} },
        execute: async () => "sunny",
        renderText: {
          running: () => ({ reactElement: true }),
          complete: () => ({ reactElement: true }),
        },
      },
    } as unknown as Toolkit;
    const { el, unmount } = mountChat(runtime, PartsWithToolSlot, {
      tools: Tools({ toolkit }),
    });

    flushTapSync(() =>
      replace({
        role: "assistant",
        status: { type: "running" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: { city: "sf" },
          },
        ],
      }),
    );
    await nextTick();
    await nextTick();
    expect(el.textContent ?? "").not.toContain("reactElement");
    expect(el.textContent ?? "").not.toContain("[object");

    unmount();
  });

  it("renders toolkit renderText for running and complete tool calls", async () => {
    const { runtime, replace } = createTestRuntime();
    const toolkit = {
      weather: {
        type: "frontend",
        description: "Looks up the weather.",
        parameters: { type: "object", properties: {} },
        execute: async () => "sunny",
        renderText: {
          running: ({ args }: { args: { city: string } }) =>
            `Checking ${args.city}...`,
          complete: ({
            args,
            result,
          }: {
            args: { city: string };
            result: string | undefined;
          }) => `${result} in ${args.city}`,
        },
      },
    } as unknown as Toolkit;
    const { el, unmount } = mountChat(runtime, PartsWithToolSlot, {
      tools: Tools({ toolkit }),
    });

    flushTapSync(() =>
      replace({
        role: "assistant",
        status: { type: "running" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: { city: "sf" },
          },
        ],
      }),
    );
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.textContent).toBe("Checking sf...");
    });

    flushTapSync(() =>
      replace({
        role: "assistant",
        status: { type: "running" },
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "weather",
            args: { city: "sf" },
            result: "sunny",
          },
        ],
      }),
    );
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.textContent).toBe("sunny in sf");
    });
    expect(el.querySelector("span.slot")).toBeNull();

    unmount();
  });
});
