import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
});
import { createApp, defineComponent, h, nextTick, type Component } from "vue";
import { flushTapSync } from "@assistant-ui/tap";
import { AuiConfig } from "@assistant-ui/store/client";
import { RuntimeAdapter, type PartState } from "@assistant-ui/core/store";
import type {
  ExternalStoreAdapter,
  ThreadMessageLike,
} from "@assistant-ui/core";
import {
  AssistantRuntimeImpl,
  ExternalStoreRuntimeCore,
} from "@assistant-ui/core/internal";
import { AuiProvider } from "../AuiProvider";
import { useAuiState } from "../useAuiState";
import { flushEvents } from "./fixtures";
import { ThreadPrimitiveMessages } from "../primitives/ThreadPrimitiveMessages";
import { ThreadPrimitiveViewport } from "../primitives/ThreadPrimitiveViewport";
import { ThreadPrimitiveViewportFooter } from "../primitives/ThreadPrimitiveViewportFooter";
import { MessagePrimitiveRoot } from "../primitives/message";
import { ThreadPrimitiveScrollToBottom } from "../primitives/ThreadPrimitiveScrollToBottom";
import { ChainOfThoughtPrimitiveParts } from "../primitives/ChainOfThoughtPrimitiveParts";
import { MessagePrimitiveParts } from "../primitives/MessagePrimitiveParts";
import {
  BranchPickerPrimitiveCount,
  BranchPickerPrimitiveNext,
  BranchPickerPrimitiveNumber,
  BranchPickerPrimitivePrevious,
} from "../primitives/branchPicker";

type DemoMessage = {
  role: "user" | "assistant";
  content: ThreadMessageLike["content"];
};

const createTestRuntime = () => {
  let messages: DemoMessage[] = [];
  let isRunning = false;
  const makeAdapter = (): ExternalStoreAdapter<DemoMessage> => ({
    messages,
    isRunning,
    convertMessage: (message) => ({
      role: message.role,
      content: message.content,
    }),
    onNew: async () => {},
  });
  const core = new ExternalStoreRuntimeCore(makeAdapter());
  const runtime = new AssistantRuntimeImpl(core);
  const append = (message: DemoMessage) => {
    messages = [...messages, message];
    core.setAdapter(makeAdapter());
  };
  const setRunning = (value: boolean) => {
    isRunning = value;
    core.setAdapter(makeAdapter());
  };
  return { runtime, append, setRunning };
};

const mockViewportGeometry = (div: HTMLElement) => {
  Object.defineProperty(div, "scrollHeight", {
    get: () => 500,
    configurable: true,
  });
  Object.defineProperty(div, "clientHeight", {
    get: () => 100,
    configurable: true,
  });
  const scrollTo = vi.fn();
  Object.defineProperty(div, "scrollTo", {
    value: scrollTo,
    configurable: true,
  });
  return scrollTo;
};

const mountChat = (runtime: AssistantRuntimeImpl, view: Component) => {
  const app = createApp(
    defineComponent({
      setup: () => () =>
        h(
          AuiProvider,
          { config: AuiConfig({ threads: RuntimeAdapter(runtime) }) },
          { default: () => h(view) },
        ),
    }),
  );
  const el = document.createElement("div");
  app.mount(el);
  return { el, unmount: () => app.unmount() };
};

describe("MessagePrimitiveParts", () => {
  const groupedContent: ThreadMessageLike["content"] = [
    { type: "text", text: "before" },
    { type: "tool-call", toolCallId: "a", toolName: "search", args: {} },
    { type: "tool-call", toolCallId: "b", toolName: "fetch", args: {} },
    { type: "reasoning", text: "first" },
    { type: "reasoning", text: "second" },
    { type: "text", text: "between" },
    { type: "reasoning", text: "last" },
  ];

  const partLabel = (part: PartState) =>
    part.type === "tool-call"
      ? part.toolName
      : part.type === "reasoning"
        ? part.text
        : part.type;

  const mountGroupedParts = (render: () => ReturnType<typeof h>) => {
    const { runtime, append } = createTestRuntime();
    flushTapSync(() => append({ role: "assistant", content: groupedContent }));
    return mountChat(runtime, () =>
      h(ThreadPrimitiveMessages, null, { default: render }),
    );
  };

  it("wraps adjacent tool calls and reasoning with their inclusive indices and rendered parts", async () => {
    const makeGroup = (name: string) =>
      defineComponent({
        props: {
          startIndex: { type: Number, required: true },
          endIndex: { type: Number, required: true },
        },
        setup:
          (props, { slots }) =>
          () =>
            h("section", [
              `${name} ${props.startIndex}..${props.endIndex}: `,
              slots.default?.(),
            ]),
      });
    const components = {
      ToolGroup: makeGroup("tools"),
      ReasoningGroup: makeGroup("reasoning"),
    };
    const Part = defineComponent({
      setup() {
        const label = useAuiState((s) => partLabel(s.part));
        return () => h("span", label.value);
      },
    });
    const { el, unmount } = mountGroupedParts(() =>
      h(MessagePrimitiveParts, { components }, { default: () => h(Part) }),
    );
    try {
      await nextTick();
      expect([...el.children].map((node) => node.textContent)).toEqual([
        "before",
        "tools 1..2: searchfetch",
        "reasoning 3..4: firstsecond",
        "between",
        "reasoning 6..6: last",
      ]);
    } finally {
      unmount();
    }
  });

  it("scopes each chain of thought to its mixed run and resolves local part indices", async () => {
    const ChainOfThought = defineComponent({
      setup() {
        const count = useAuiState((s) => s.chainOfThought.parts.length);
        return () =>
          h("section", [
            `${count.value}: `,
            h(ChainOfThoughtPrimitiveParts, null, {
              default: ({ part }: { part: PartState }) =>
                h("span", partLabel(part)),
            }),
          ]);
      },
    });
    const { el, unmount } = mountGroupedParts(() =>
      h(
        MessagePrimitiveParts,
        { components: { ChainOfThought } },
        { default: () => "outside" },
      ),
    );
    try {
      await nextTick();
      expect([...el.children].map((node) => node.textContent)).toEqual([
        "before",
        "4: searchfetchfirstsecond",
        "between",
        "1: last",
      ]);
      expect(el.textContent).not.toContain("outside");
    } finally {
      unmount();
    }
  });

  it("renders text parts by default and routes typed slots in order", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ThreadPrimitiveMessages, null, {
          default: () =>
            h("li", null, [
              h(MessagePrimitiveParts, null, {
                "tool-call": () => {
                  const ToolProbe = defineComponent({
                    setup() {
                      const name = useAuiState((s) =>
                        s.part.type === "tool-call" ? s.part.toolName : "",
                      );
                      return () => h("span", { class: "tool" }, name.value);
                    },
                  });
                  return h(ToolProbe);
                },
              }),
            ]),
        }),
    });
    const { el, unmount } = mountChat(runtime, View);

    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          { type: "text", text: "before " },
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: {},
          },
          { type: "text", text: " after" },
        ],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("li")).not.toBeNull();
      expect(el.querySelector("span.tool")?.textContent).toBe("search");
    });
    expect(el.querySelector("li")!.textContent).toBe("before search after");

    unmount();
  });

  it("keeps text rendering when only a default slot is provided", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h("li", null, [
          h(ThreadPrimitiveMessages, null, {
            default: () =>
              h(MessagePrimitiveParts, null, {
                default: () => h("span", { class: "fallback" }, "[tool]"),
              }),
          }),
        ]),
    });
    const { el, unmount } = mountChat(runtime, View);

    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          { type: "text", text: "hello" },
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: {},
          },
        ],
      }),
    );

    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("span.fallback")).not.toBeNull();
    });
    expect(el.querySelector("li")!.textContent).toBe("hello[tool]");

    unmount();
  });
});

describe("MessagePrimitiveParts dev warning", () => {
  it("warns once per unhandled part type across instances and remounts", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ThreadPrimitiveMessages, null, {
          default: () => h(MessagePrimitiveParts),
        }),
    });
    flushTapSync(() =>
      append({
        role: "assistant",
        content: [
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "search",
            args: {},
          },
          {
            type: "tool-call",
            toolCallId: "call-2",
            toolName: "search",
            args: {},
          },
          { type: "reasoning", text: "thinking" },
          { type: "text", text: "visible" },
        ],
      }),
    );
    for (let mount = 0; mount < 2; mount++) {
      const { el, unmount } = mountChat(runtime, View);
      try {
        await nextTick();
        expect(el.textContent).toBe("visible");
        expect(warn).toHaveBeenCalledTimes(2);
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('no slot for part type "tool-call"'),
        );
        expect(warn).toHaveBeenCalledWith(
          expect.stringContaining('no slot for part type "reasoning"'),
        );
      } finally {
        unmount();
      }
    }
  });
});

describe("BranchPickerPrimitive", () => {
  it("disables both directions and renders 1/1 on a single branch", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ThreadPrimitiveMessages, null, {
          default: () => [
            h(
              BranchPickerPrimitivePrevious,
              { class: "prev" },
              { default: () => "<" },
            ),
            h("span", { class: "pos" }, [
              h(BranchPickerPrimitiveNumber),
              " / ",
              h(BranchPickerPrimitiveCount),
            ]),
            h(
              BranchPickerPrimitiveNext,
              { class: "next" },
              { default: () => ">" },
            ),
          ],
        }),
    });
    const { el, unmount } = mountChat(runtime, View);

    flushTapSync(() =>
      append({ role: "user", content: [{ type: "text", text: "hi" }] }),
    );
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector(".pos")).not.toBeNull();
    });

    expect(el.querySelector(".pos")!.textContent).toBe("1 / 1");
    expect(el.querySelector<HTMLButtonElement>(".prev")!.disabled).toBe(true);
    expect(el.querySelector<HTMLButtonElement>(".next")!.disabled).toBe(true);

    unmount();
  });
});

describe("ThreadPrimitiveViewport", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
    });
  });

  afterEach(() => vi.useRealTimers());

  const flushFrame = async () => {
    await nextTick();
    await flushEvents();
    vi.advanceTimersToNextFrame();
    await nextTick();
  };

  it("mounts as a scroll container and renders its slot", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          { class: "viewport" },
          { default: () => h("p", { class: "content" }, "hello") },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);

    expect(el.querySelector("div.viewport p.content")?.textContent).toBe(
      "hello",
    );

    flushTapSync(() =>
      append({ role: "user", content: [{ type: "text", text: "hi" }] }),
    );
    await nextTick();

    unmount();
  });

  it("follows content growth while pinned and stops after a user scrolls up", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          { class: "viewport" },
          {
            default: () =>
              h(ThreadPrimitiveMessages, null, {
                default: () => h("p", "row"),
              }),
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);

    const div = el.querySelector<HTMLElement>("div.viewport")!;
    let scrollHeight = 500;
    let scrollTop = 0;
    Object.defineProperty(div, "scrollHeight", {
      get: () => scrollHeight,
      configurable: true,
    });
    Object.defineProperty(div, "clientHeight", {
      get: () => 100,
      configurable: true,
    });
    Object.defineProperty(div, "scrollTop", {
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
      configurable: true,
    });
    const scrollTo = vi.fn(({ top }: { top: number }) => {
      scrollTop = Math.max(0, Math.min(top, scrollHeight - 100));
    });
    Object.defineProperty(div, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });

    flushTapSync(() =>
      append({ role: "user", content: [{ type: "text", text: "one" }] }),
    );
    await flushFrame();
    expect(scrollTo).toHaveBeenCalled();
    div.dispatchEvent(new Event("scroll"));
    const callsWhilePinned = scrollTo.mock.calls.length;

    scrollHeight = 600;
    flushTapSync(() =>
      append({ role: "assistant", content: [{ type: "text", text: "two" }] }),
    );
    await flushFrame();
    expect(scrollTo.mock.calls.length).toBeGreaterThan(callsWhilePinned);
    div.dispatchEvent(new Event("scroll"));
    await flushFrame();

    div.dispatchEvent(new Event("pointerdown"));
    scrollTop = 50;
    div.dispatchEvent(new Event("scroll"));
    const callsAfterUnpin = scrollTo.mock.calls.length;

    scrollHeight = 700;
    flushTapSync(() =>
      append({ role: "user", content: [{ type: "text", text: "three" }] }),
    );
    await flushFrame();
    expect(el.querySelectorAll("p")).toHaveLength(3);
    expect(scrollTo.mock.calls.length).toBe(callsAfterUnpin);

    unmount();
  });

  it("pauses following when a message disclosure expands", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          {
            class: "viewport",
            scrollToBottomOnInitialize: false,
          },
          {
            default: () =>
              h(ThreadPrimitiveMessages, null, {
                default: () =>
                  h(MessagePrimitiveRoot, null, {
                    default: () =>
                      h(
                        "button",
                        { class: "disclosure", "aria-expanded": "false" },
                        "Expand",
                      ),
                  }),
              }),
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);
    const div = el.querySelector<HTMLElement>("div.viewport")!;
    let scrollHeight = 500;
    let scrollTop = 400;
    Object.defineProperties(div, {
      scrollHeight: {
        get: () => scrollHeight,
        configurable: true,
      },
      clientHeight: { value: 100, configurable: true },
      scrollTop: {
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = value;
        },
        configurable: true,
      },
    });
    const scrollTo = vi.fn(({ top }: { top: number }) => {
      scrollTop = Math.max(0, Math.min(top, scrollHeight - 100));
      div.dispatchEvent(new Event("scroll"));
    });
    Object.defineProperty(div, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });

    flushTapSync(() =>
      append({ role: "assistant", content: [{ type: "text", text: "one" }] }),
    );
    await flushFrame();
    expect(el.querySelector("[data-message-id]")).not.toBeNull();
    expect(scrollTo).toHaveBeenCalled();
    scrollTo.mockClear();

    const disclosure =
      el.querySelector<HTMLButtonElement>("button.disclosure")!;
    disclosure.addEventListener("click", (event) => {
      disclosure.setAttribute("aria-expanded", "true");
      event.stopPropagation();
    });
    disclosure.click();
    scrollHeight = 600;
    el.querySelector("[data-message-id]")!.append(document.createElement("p"));
    await flushFrame();

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollTop).toBe(400);
    unmount();
  });

  it("stays put when every scroll option is disabled", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          {
            class: "viewport",
            autoScroll: false,
            scrollToBottomOnInitialize: false,
            scrollToBottomOnRunStart: false,
          },
          {
            default: () =>
              h(ThreadPrimitiveMessages, null, {
                default: () => h("p", "row"),
              }),
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);

    const div = el.querySelector<HTMLElement>("div.viewport")!;
    Object.defineProperty(div, "scrollHeight", {
      get: () => 500,
      configurable: true,
    });
    Object.defineProperty(div, "clientHeight", {
      get: () => 100,
      configurable: true,
    });
    const scrollTo = vi.fn();
    Object.defineProperty(div, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });

    flushTapSync(() =>
      append({ role: "user", content: [{ type: "text", text: "one" }] }),
    );
    await flushFrame();
    expect(el.querySelectorAll("p")).toHaveLength(1);
    expect(scrollTo).not.toHaveBeenCalled();

    unmount();
  });

  it("scrolls on run start and stays put when that option is disabled", async () => {
    const active = createTestRuntime();
    const ActiveView = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          {
            class: "viewport",
            autoScroll: false,
            scrollToBottomOnInitialize: false,
          },
          { default: () => h("p", "row") },
        ),
    });
    const mountedActive = mountChat(active.runtime, ActiveView);
    const activeScrollTo = mockViewportGeometry(
      mountedActive.el.querySelector<HTMLElement>("div.viewport")!,
    );

    flushTapSync(() => active.setRunning(true));
    await flushFrame();
    expect(activeScrollTo).toHaveBeenCalledWith({ top: 500, behavior: "auto" });
    mountedActive.unmount();

    const disabled = createTestRuntime();
    const DisabledView = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          {
            class: "viewport",
            autoScroll: false,
            scrollToBottomOnInitialize: false,
            scrollToBottomOnRunStart: false,
          },
          { default: () => h("p", "row") },
        ),
    });
    const mountedDisabled = mountChat(disabled.runtime, DisabledView);
    const disabledScrollTo = mockViewportGeometry(
      mountedDisabled.el.querySelector<HTMLElement>("div.viewport")!,
    );

    flushTapSync(() => disabled.setRunning(true));
    await flushFrame();
    expect(disabledScrollTo).not.toHaveBeenCalled();

    mountedDisabled.unmount();
  });

  it("enables scroll-to-bottom only while scrolled up and scrolls on click", async () => {
    const { runtime } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          { class: "viewport" },
          {
            default: () => [
              h(ThreadPrimitiveMessages, null, {
                default: () => h("p", "row"),
              }),
              h(
                ThreadPrimitiveScrollToBottom,
                { class: "jump" },
                { default: () => "Jump" },
              ),
            ],
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);

    const div = el.querySelector<HTMLElement>("div.viewport")!;
    let scrollTop = 400;
    Object.defineProperty(div, "scrollHeight", {
      get: () => 500,
      configurable: true,
    });
    Object.defineProperty(div, "clientHeight", {
      get: () => 100,
      configurable: true,
    });
    Object.defineProperty(div, "scrollTop", {
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
      configurable: true,
    });
    const scrollTo = vi.fn(({ top }: { top: number }) => {
      scrollTop = Math.max(0, Math.min(top, 400));
    });
    Object.defineProperty(div, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });

    div.dispatchEvent(new Event("scroll"));
    const button = el.querySelector<HTMLButtonElement>("button.jump")!;
    expect(button.disabled).toBe(true);

    scrollTop = 50;
    div.dispatchEvent(new Event("scroll"));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector<HTMLButtonElement>("button.jump")!.disabled).toBe(
        false,
      );
    });

    el.querySelector<HTMLButtonElement>("button.jump")!.click();
    expect(scrollTo).toHaveBeenCalledWith({ top: 500, behavior: "auto" });
    div.dispatchEvent(new Event("scroll"));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector<HTMLButtonElement>("button.jump")!.disabled).toBe(
        true,
      );
    });

    unmount();
  });

  it("updates at-bottom state when a footer height changes", async () => {
    const observers = new Set<ResizeObserverMock>();
    class ResizeObserverMock {
      element: Element | null = null;
      readonly callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        observers.add(this);
      }

      observe(element: Element) {
        this.element = element;
      }

      unobserve() {}

      disconnect() {
        observers.delete(this);
      }

      takeRecords() {
        return [];
      }

      trigger() {
        this.callback([], this);
      }
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);

    const { runtime } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          { class: "viewport" },
          {
            default: () => [
              h(ThreadPrimitiveViewportFooter, { class: "footer" }),
              h(
                ThreadPrimitiveScrollToBottom,
                { class: "jump" },
                { default: () => "Jump" },
              ),
            ],
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);
    const div = el.querySelector<HTMLElement>("div.viewport")!;
    const footer = el.querySelector<HTMLElement>("div.footer")!;
    let scrollTop = 350;
    let footerHeight = 0;
    Object.defineProperty(div, "scrollHeight", {
      get: () => 500,
      configurable: true,
    });
    Object.defineProperty(div, "clientHeight", {
      get: () => 100,
      configurable: true,
    });
    Object.defineProperty(div, "scrollTop", {
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
      configurable: true,
    });
    Object.defineProperty(footer, "offsetHeight", {
      get: () => footerHeight,
      configurable: true,
    });

    try {
      await nextTick();
      expect(
        [...observers].some((observer) => observer.element === footer),
      ).toBe(true);
      scrollTop = 0;
      div.dispatchEvent(new Event("scroll"));
      scrollTop = 350;
      div.dispatchEvent(new Event("scroll"));
      await nextTick();
      expect(el.querySelector<HTMLButtonElement>("button.jump")!.disabled).toBe(
        false,
      );

      footerHeight = 50;
      expect(footer.offsetHeight).toBe(50);
      for (const observer of observers) {
        if (observer.element === footer) observer.trigger();
      }
      await nextTick();
      expect(el.querySelector<HTMLButtonElement>("button.jump")!.disabled).toBe(
        true,
      );

      footerHeight = 0;
      for (const observer of observers) {
        if (observer.element === footer) observer.trigger();
      }
      await nextTick();
      expect(el.querySelector<HTMLButtonElement>("button.jump")!.disabled).toBe(
        false,
      );
    } finally {
      Reflect.deleteProperty(div, "scrollHeight");
      Reflect.deleteProperty(div, "clientHeight");
      Reflect.deleteProperty(div, "scrollTop");
      Reflect.deleteProperty(footer, "offsetHeight");
      unmount();
      vi.unstubAllGlobals();
    }
  });

  it("keeps MutationObserver content observation when ResizeObserver is unavailable", async () => {
    vi.stubGlobal("ResizeObserver", undefined);
    const { runtime } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(
          ThreadPrimitiveViewport,
          { class: "viewport" },
          {
            default: () => [
              h(ThreadPrimitiveViewportFooter, { class: "footer" }),
              h("p", "content"),
            ],
          },
        ),
    });
    const { el, unmount } = mountChat(runtime, View);
    const div = el.querySelector<HTMLElement>("div.viewport")!;
    let scrollHeight = 500;
    let scrollTop = 400;
    Object.defineProperty(div, "scrollHeight", {
      get: () => scrollHeight,
      configurable: true,
    });
    Object.defineProperty(div, "clientHeight", {
      get: () => 100,
      configurable: true,
    });
    Object.defineProperty(div, "scrollTop", {
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
      configurable: true,
    });
    const scrollTo = vi.fn(({ top }: ScrollToOptions) => {
      scrollTop = Math.max(0, Math.min(top ?? 0, scrollHeight - 100));
      div.dispatchEvent(new Event("scroll"));
    });
    Object.defineProperty(div, "scrollTo", {
      value: scrollTo,
      configurable: true,
    });

    try {
      await nextTick();
      expect(el.querySelector("div.footer")).not.toBeNull();
      div.dispatchEvent(new Event("scroll"));
      scrollHeight = 600;
      div.append(document.createElement("span"));
      await vi.waitFor(() => {
        expect(scrollTo).toHaveBeenCalledWith({
          top: 600,
          behavior: "instant",
        });
      });
    } finally {
      Reflect.deleteProperty(div, "scrollHeight");
      Reflect.deleteProperty(div, "clientHeight");
      Reflect.deleteProperty(div, "scrollTop");
      Reflect.deleteProperty(div, "scrollTo");
      unmount();
      vi.unstubAllGlobals();
    }
  });

  it("disables scroll-to-bottom outside a viewport and warns once across instances and remounts", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { runtime } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        [0, 1].map((key) =>
          h(
            ThreadPrimitiveScrollToBottom,
            { key, class: "jump" },
            { default: () => "Jump" },
          ),
        ),
    });
    for (let mount = 0; mount < 2; mount++) {
      const { el, unmount } = mountChat(runtime, View);
      try {
        const buttons = el.querySelectorAll<HTMLButtonElement>("button.jump");
        expect([...buttons].map((button) => button.disabled)).toEqual([
          true,
          true,
        ]);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain("no surrounding");
      } finally {
        unmount();
      }
    }
  });
});
