import { describe, expect, it, vi } from "vitest";
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  watch,
  type Component,
} from "vue";
import { flushTapSync } from "@assistant-ui/tap";
import { AuiConfig } from "@assistant-ui/store/client";
import { RuntimeAdapter } from "@assistant-ui/core/store";
import type { AppendMessage, ExternalStoreAdapter } from "@assistant-ui/core";
import {
  AssistantRuntimeImpl,
  ExternalStoreRuntimeCore,
} from "@assistant-ui/core/internal";
import { AuiProvider } from "../AuiProvider";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { ThreadPrimitiveMessages } from "../primitives/ThreadPrimitiveMessages";
import { ComposerPrimitiveInput } from "../primitives/ComposerPrimitiveInput";
import { ComposerPrimitiveSend } from "../primitives/ComposerPrimitiveSend";
import { ComposerPrimitiveCancel } from "../primitives/ComposerPrimitiveCancel";

type DemoMessage = { role: "user" | "assistant"; text: string };

const createTestRuntime = () => {
  let messages: DemoMessage[] = [];
  let isRunning = false;
  let isDisabled = false;
  const onNew = vi.fn<(message: AppendMessage) => Promise<void>>(
    async () => {},
  );
  const onCancel = vi.fn(async () => {});
  const makeAdapter = (): ExternalStoreAdapter<DemoMessage> => ({
    messages,
    isRunning,
    isDisabled,
    convertMessage: (message) => ({
      role: message.role,
      content: [{ type: "text", text: message.text }],
    }),
    onNew,
    onCancel,
  });
  const core = new ExternalStoreRuntimeCore(makeAdapter());
  const runtime = new AssistantRuntimeImpl(core);
  const sync = () => core.setAdapter(makeAdapter());
  const append = (message: DemoMessage) => {
    messages = [...messages, message];
    sync();
  };
  const setRunning = (value: boolean) => {
    isRunning = value;
    sync();
  };
  const setDisabled = (value: boolean) => {
    isDisabled = value;
    sync();
  };
  return { runtime, append, setRunning, setDisabled, onNew, onCancel };
};

const MessageProbe = defineComponent({
  setup() {
    const role = useAuiState((s) => s.message.role);
    const text = useAuiState((s) => {
      const part = s.message.content[0];
      return part?.type === "text" ? part.text : "";
    });
    return () => h("li", { class: "msg", "data-role": role.value }, text.value);
  },
});

const LimitedInput = defineComponent({
  setup() {
    const aui = useAui();
    const text = useAuiState((s) => s.composer.text);
    watch(text, (value) => aui.composer.setText(value.slice(0, 5)));
    return () => h(ComposerPrimitiveInput);
  },
});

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

describe("vue primitives", () => {
  it("renders one scoped slot instance per thread message", async () => {
    const { runtime, append } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ThreadPrimitiveMessages, null, { default: () => h(MessageProbe) }),
    });
    const { el, unmount } = mountChat(runtime, View);

    expect(el.querySelectorAll("li.msg")).toHaveLength(0);

    flushTapSync(() => append({ role: "user", text: "hi" }));
    flushTapSync(() => append({ role: "assistant", text: "hello!" }));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelectorAll("li.msg")).toHaveLength(2);
    });

    const items = [...el.querySelectorAll("li.msg")];
    expect(items.map((item) => item.getAttribute("data-role"))).toEqual([
      "user",
      "assistant",
    ]);
    expect(items.map((item) => item.textContent)).toEqual(["hi", "hello!"]);

    unmount();
  });

  it("binds the composer text and submits on Enter", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => h(ComposerPrimitiveInput),
    });
    const { el, unmount } = mountChat(runtime, View);

    const textarea = el.querySelector("textarea")!;
    textarea.value = "hello";
    textarea.dispatchEvent(new Event("input"));

    textarea.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", cancelable: true }),
    );
    await vi.waitFor(() => {
      expect(onNew).toHaveBeenCalledTimes(1);
    });
    expect(onNew.mock.calls[0]![0]).toMatchObject({
      content: [{ type: "text", text: "hello" }],
    });

    unmount();
  });

  it("shows the composer text when a watcher corrects what was typed", async () => {
    const { runtime } = createTestRuntime();
    const { el, unmount } = mountChat(runtime, LimitedInput);

    const textarea = el.querySelector("textarea")!;
    for (const value of ["12345", "123456"]) {
      textarea.value = value;
      textarea.dispatchEvent(new Event("input"));
      await nextTick();
      expect(runtime.thread.composer.getState().text).toBe("12345");
      expect(textarea.value).toBe("12345");
    }

    unmount();
  });

  it("applies a correction to composing text once the composition ends", async () => {
    const { runtime } = createTestRuntime();
    const { el, unmount } = mountChat(runtime, LimitedInput);

    const textarea = el.querySelector("textarea")!;
    for (const value of ["12345", "123456"]) {
      textarea.value = value;
      textarea.dispatchEvent(new InputEvent("input", { isComposing: true }));
      await nextTick();
      expect(runtime.thread.composer.getState().text).toBe("12345");
      expect(textarea.value).toBe(value);
    }

    textarea.dispatchEvent(new CompositionEvent("compositionend"));
    await nextTick();
    expect(textarea.value).toBe("12345");

    unmount();
  });

  it("keeps Shift+Enter and IME composition as newlines", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => h(ComposerPrimitiveInput),
    });
    const { el, unmount } = mountChat(runtime, View);

    const textarea = el.querySelector("textarea")!;
    textarea.value = "hello";
    textarea.dispatchEvent(new Event("input"));

    const shiftEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      shiftKey: true,
      cancelable: true,
    });
    expect(textarea.dispatchEvent(shiftEnter)).toBe(true);

    const composingEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      isComposing: true,
      cancelable: true,
    });
    expect(textarea.dispatchEvent(composingEnter)).toBe(true);

    await vi.waitFor(() => {
      expect(runtime.thread.composer.getState().text).toBe("hello");
    });
    expect(onNew).not.toHaveBeenCalled();

    unmount();
  });

  it("does not submit on Safari's post-compositionend Enter", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => h(ComposerPrimitiveInput),
    });
    const { el, unmount } = mountChat(runtime, View);

    const textarea = el.querySelector("textarea")!;
    textarea.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    textarea.value = "hello";
    textarea.dispatchEvent(
      new InputEvent("input", { bubbles: true, isComposing: true }),
    );
    textarea.dispatchEvent(
      new CompositionEvent("compositionend", {
        data: "hello",
        bubbles: true,
      }),
    );

    const composingEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      keyCode: 229,
      isComposing: false,
      cancelable: true,
    });
    expect(textarea.dispatchEvent(composingEnter)).toBe(true);
    await vi.waitFor(() => {
      expect(runtime.thread.composer.getState().text).toBe("hello");
    });
    expect(onNew).not.toHaveBeenCalled();

    const plainEnter = new KeyboardEvent("keydown", {
      key: "Enter",
      keyCode: 13,
      cancelable: true,
    });
    expect(textarea.dispatchEvent(plainEnter)).toBe(false);
    await vi.waitFor(() => {
      expect(onNew).toHaveBeenCalledTimes(1);
    });

    unmount();
  });

  it("does not submit on Enter when submitOnEnter is false", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => h(ComposerPrimitiveInput, { submitOnEnter: false }),
    });
    const { el, unmount } = mountChat(runtime, View);

    const textarea = el.querySelector("textarea")!;
    textarea.value = "hello";
    textarea.dispatchEvent(new Event("input"));
    const enter = new KeyboardEvent("keydown", {
      key: "Enter",
      cancelable: true,
    });
    expect(textarea.dispatchEvent(enter)).toBe(true);

    await vi.waitFor(() => {
      expect(runtime.thread.composer.getState().text).toBe("hello");
    });
    expect(onNew).not.toHaveBeenCalled();

    unmount();
  });

  it("disables the input while the thread is disabled", async () => {
    const { runtime, setDisabled } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => h(ComposerPrimitiveInput),
    });
    const { el, unmount } = mountChat(runtime, View);

    expect(el.querySelector("textarea")!.disabled).toBe(false);

    flushTapSync(() => setDisabled(true));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("textarea")!.disabled).toBe(true);
    });

    unmount();
  });

  it("defaults the textarea name and direction unless overridden", () => {
    const { runtime } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => [
        h(ComposerPrimitiveInput),
        h(ComposerPrimitiveInput, { name: "prompt", dir: "ltr" }),
      ],
    });
    const { el, unmount } = mountChat(runtime, View);

    const inputs = [...el.querySelectorAll("textarea")];
    expect(inputs.map((input) => input.name)).toEqual(["input", "prompt"]);
    expect(inputs.map((input) => input.dir)).toEqual(["auto", "ltr"]);

    unmount();
  });

  it("cancels a running turn through the cancel button", async () => {
    const { runtime, setRunning, onCancel } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ComposerPrimitiveCancel, null, { default: () => "Stop" }),
    });
    const { el, unmount } = mountChat(runtime, View);

    flushTapSync(() => setRunning(true));
    const button = el.querySelector("button")!;
    await vi.waitFor(async () => {
      await nextTick();
      expect(button.disabled).toBe(false);
    });

    button.click();
    await vi.waitFor(() => {
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    unmount();
  });

  it("disables send on an empty composer and sends on click", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => [
        h(ComposerPrimitiveInput),
        h(ComposerPrimitiveSend, null, { default: () => "Send" }),
      ],
    });
    const { el, unmount } = mountChat(runtime, View);

    const button = el.querySelector("button")!;
    expect(button.disabled).toBe(true);

    const textarea = el.querySelector("textarea")!;
    textarea.value = "hello";
    textarea.dispatchEvent(new Event("input"));
    await vi.waitFor(async () => {
      await nextTick();
      expect(button.disabled).toBe(false);
    });

    button.click();
    await vi.waitFor(() => {
      expect(onNew).toHaveBeenCalledTimes(1);
    });

    unmount();
  });

  it("stays inert for a message edit composer that is not editing", async () => {
    const { runtime, append, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () =>
        h(ThreadPrimitiveMessages, null, {
          default: () => h(ComposerPrimitiveInput),
        }),
    });
    const { el, unmount } = mountChat(runtime, View);

    flushTapSync(() => append({ role: "user", text: "hi" }));
    await vi.waitFor(async () => {
      await nextTick();
      expect(el.querySelector("textarea")).not.toBeNull();
    });

    const textarea = el.querySelector("textarea")!;
    expect(textarea.value).toBe("");
    textarea.value = "typing";
    textarea.dispatchEvent(new Event("input"));

    expect(textarea.value).toBe("");
    await new Promise((resolve) => setTimeout(resolve));
    expect(onNew).not.toHaveBeenCalled();

    unmount();
  });

  it("keeps a caller-disabled send button disabled and inert", async () => {
    const { runtime, onNew } = createTestRuntime();
    const View = defineComponent({
      setup: () => () => [
        h(ComposerPrimitiveInput),
        h(
          ComposerPrimitiveSend,
          { disabled: true },
          {
            default: () => "Send",
          },
        ),
      ],
    });
    const { el, unmount } = mountChat(runtime, View);

    const textarea = el.querySelector("textarea")!;
    textarea.value = "hello";
    flushTapSync(() => textarea.dispatchEvent(new Event("input")));

    const button = el.querySelector("button")!;
    await nextTick();
    expect(button.disabled).toBe(true);

    button.disabled = false;
    button.click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(onNew).not.toHaveBeenCalled();

    unmount();
  });

  it("disables cancel while the runtime cannot cancel", () => {
    const runtime = new AssistantRuntimeImpl(
      new ExternalStoreRuntimeCore({
        messages: [] as DemoMessage[],
        convertMessage: (message: DemoMessage) => ({
          role: message.role,
          content: [{ type: "text", text: message.text }],
        }),
        onNew: async () => {},
      }),
    );
    const View = defineComponent({
      setup: () => () =>
        h(ComposerPrimitiveCancel, null, { default: () => "Stop" }),
    });
    const { el, unmount } = mountChat(runtime, View);

    expect(el.querySelector("button")!.disabled).toBe(true);

    unmount();
  });
});
