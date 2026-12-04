import { describe, expect, it, vi } from "vitest";
import {
  actionBarCopyDisabled,
  attachmentThumbLabel,
  actionBarEditDisabled,
  actionBarFloatStatus,
  actionBarReloadDisabled,
  actionBarSpeakDisabled,
  branchPickerNextDisabled,
  branchPickerPreviousDisabled,
  composerCancelDisabled,
  composerInputDisabled,
  composerResumeDisabled,
  composerSendDisabled,
  suggestionSendMode,
  suggestionTriggerDisabled,
  triggerSuggestion,
} from "./primitive-predicates";

const state = (partial: Record<string, unknown>) => partial as never;

describe("primitive predicates", () => {
  describe("composerResumeDisabled", () => {
    const base = {
      thread: {
        isDisabled: false,
        isRunning: false,
        voice: undefined,
        canResume: true,
      },
      composer: { type: "thread", isEmpty: true },
    };

    it("enables resume when every gate is clear", () => {
      expect(composerResumeDisabled(state(base))).toBe(false);
    });

    it.each([
      ["a disabled thread", { isDisabled: true }],
      ["a running thread", { isRunning: true }],
      ["a connected voice session", { voice: {} }],
      ["an unavailable checkpoint", { canResume: false }],
      ["undefined checkpoint availability", { canResume: undefined }],
    ])("disables resume for %s alone", (_name, thread) => {
      expect(
        composerResumeDisabled(
          state({ ...base, thread: { ...base.thread, ...thread } }),
        ),
      ).toBe(true);
    });

    it.each([
      ["an edit composer", { type: "edit" }],
      ["a nonempty composer", { isEmpty: false }],
    ])("disables resume for %s alone", (_name, composer) => {
      expect(
        composerResumeDisabled(
          state({ ...base, composer: { ...base.composer, ...composer } }),
        ),
      ).toBe(true);
    });

    it("disables resume when a custom thread omits canResume", () => {
      const { canResume: _canResume, ...thread } = base.thread;
      expect(composerResumeDisabled(state({ ...base, thread }))).toBe(true);
    });
  });

  it("composerSendDisabled requires canSend and either an idle thread or a queue", () => {
    const composer = { canSend: true };
    expect(
      composerSendDisabled(
        state({
          composer,
          thread: { isRunning: false, capabilities: { queue: false } },
        }),
      ),
    ).toBe(false);
    expect(
      composerSendDisabled(
        state({
          composer,
          thread: { isRunning: true, capabilities: { queue: true } },
        }),
      ),
    ).toBe(false);
    expect(
      composerSendDisabled(
        state({
          composer,
          thread: { isRunning: true, capabilities: { queue: false } },
        }),
      ),
    ).toBe(true);
    expect(
      composerSendDisabled(
        state({
          composer: { canSend: false },
          thread: { isRunning: false, capabilities: { queue: false } },
        }),
      ),
    ).toBe(true);
  });

  it("composerSendDisabled blocks a disabled thread", () => {
    expect(
      composerSendDisabled(
        state({
          composer: { canSend: true },
          thread: {
            isDisabled: true,
            isRunning: false,
            capabilities: { queue: false },
          },
        }),
      ),
    ).toBe(true);
  });

  describe("actionBarFloatStatus", () => {
    it.each([
      [true, true, undefined, "hidden"],
      [true, false, "in-progress", "hidden"],
      [true, false, "stale", "floating"],
      [false, true, "in-progress", "floating"],
    ] as const)(
      "with a locked bar, hideWhenRunning=%s, isRunning=%s and runState=%s give %s",
      (hideWhenRunning, isRunning, runState, expected) => {
        expect(
          actionBarFloatStatus(
            state({ thread: { isRunning }, message: { runState } }),
            {
              hideWhenRunning,
              autohide: "always",
              autohideFloat: "always",
              forceVisible: true,
            },
          ),
        ).toBe(expected);
      },
    );

    it.each([
      ["always", true, "hidden"],
      ["not-last", false, "hidden"],
      ["not-last", true, "normal"],
      ["never", false, "normal"],
      [undefined, false, "normal"],
    ] as const)(
      "without interaction, autohide=%s and isLast=%s give %s",
      (autohide, isLast, expected) => {
        expect(
          actionBarFloatStatus(
            state({ message: { isLast, isHovering: false } }),
            {
              autohide,
              autohideFloat: "always",
            },
          ),
        ).toBe(expected);
      },
    );

    it.each([
      [true, false, "always", 2, "floating"],
      [false, true, "single-branch", 1, "floating"],
      [false, true, "single-branch", 2, "normal"],
      [true, false, "never", 1, "normal"],
    ] as const)(
      "with autohide enabled, hover=%s, lock=%s, float=%s and branchCount=%i give %s",
      (isHovering, forceVisible, autohideFloat, branchCount, expected) => {
        expect(
          actionBarFloatStatus(
            state({ message: { isHovering, branchCount } }),
            {
              autohide: "always",
              autohideFloat,
              forceVisible,
            },
          ),
        ).toBe(expected);
      },
    );
  });

  it("actionBarEditDisabled blocks edits on a disabled thread", () => {
    const base = {
      composer: { isEditing: false },
      optional: { thread: { capabilities: { edit: true } } },
    };
    expect(actionBarEditDisabled(state(base))).toBe(false);
    expect(
      actionBarEditDisabled(
        state({
          ...base,
          optional: { thread: { ...base.optional.thread, isDisabled: true } },
        }),
      ),
    ).toBe(true);
  });

  it("composerSendDisabled leaves a spoken reply in progress to canSend while a voice session is connected", () => {
    const voice = { status: { type: "running" }, canSendText: true };
    expect(
      composerSendDisabled(
        state({
          composer: { canSend: true },
          thread: { isRunning: true, capabilities: { queue: false }, voice },
        }),
      ),
    ).toBe(false);
    expect(
      composerSendDisabled(
        state({
          composer: { canSend: false },
          thread: { isRunning: true, capabilities: { queue: false }, voice },
        }),
      ),
    ).toBe(true);
  });

  it("actionBarReloadDisabled rejects user messages, busy threads, and runtimes without reload", () => {
    const thread = {
      isRunning: false,
      isDisabled: false,
      capabilities: { reload: true },
    };
    expect(
      actionBarReloadDisabled(
        state({ thread, message: { role: "assistant" } }),
      ),
    ).toBe(false);
    expect(
      actionBarReloadDisabled(
        state({
          thread: { ...thread, voice: {} },
          message: { role: "assistant" },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarReloadDisabled(state({ thread, message: { role: "user" } })),
    ).toBe(true);
    expect(
      actionBarReloadDisabled(
        state({
          thread: { ...thread, isRunning: true },
          message: { role: "assistant" },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarReloadDisabled(
        state({
          thread: { ...thread, capabilities: { reload: false } },
          message: { role: "assistant" },
        }),
      ),
    ).toBe(true);
  });

  it("actionBarCopyDisabled requires settled content with non-empty text", () => {
    expect(
      actionBarCopyDisabled(
        state({
          message: {
            role: "assistant",
            status: { type: "complete" },
            parts: [{ type: "text", text: "hi" }],
          },
        }),
      ),
    ).toBe(false);
    expect(
      actionBarCopyDisabled(
        state({
          message: {
            role: "assistant",
            status: { type: "running" },
            parts: [{ type: "text", text: "hi" }],
          },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarCopyDisabled(
        state({
          message: {
            role: "user",
            status: undefined,
            parts: [{ type: "text", text: "" }],
          },
        }),
      ),
    ).toBe(true);
  });

  it("actionBarSpeakDisabled also requires speech support", () => {
    const message = {
      role: "assistant",
      status: { type: "complete" },
      parts: [{ type: "text", text: "hi" }],
    };
    expect(
      actionBarSpeakDisabled(
        state({
          optional: { thread: { capabilities: { speech: true } } },
          message,
        }),
      ),
    ).toBe(false);
    expect(
      actionBarSpeakDisabled(
        state({
          optional: { thread: { capabilities: { speech: false } } },
          message,
        }),
      ),
    ).toBe(true);
    expect(
      actionBarSpeakDisabled(
        state({ optional: { thread: undefined }, message }),
      ),
    ).toBe(true);
  });

  it("branch picker predicates respect bounds and run capabilities", () => {
    const thread = {
      isRunning: false,
      capabilities: { switchToBranch: true, switchBranchDuringRun: false },
    };
    const message = { branchNumber: 2, branchCount: 3 };
    expect(branchPickerPreviousDisabled(state({ thread, message }))).toBe(
      false,
    );
    expect(branchPickerNextDisabled(state({ thread, message }))).toBe(false);
    expect(
      branchPickerPreviousDisabled(
        state({ thread, message: { ...message, branchNumber: 1 } }),
      ),
    ).toBe(true);
    expect(
      branchPickerNextDisabled(
        state({ thread, message: { ...message, branchNumber: 3 } }),
      ),
    ).toBe(true);
    expect(
      branchPickerNextDisabled(
        state({ thread: { ...thread, isRunning: true }, message }),
      ),
    ).toBe(true);
    const noSwitching = {
      ...thread,
      capabilities: { ...thread.capabilities, switchToBranch: false },
    };
    expect(
      branchPickerPreviousDisabled(state({ thread: noSwitching, message })),
    ).toBe(true);
    expect(
      branchPickerNextDisabled(state({ thread: noSwitching, message })),
    ).toBe(true);
  });

  describe("attachmentThumbLabel", () => {
    it.each([
      ["photo.png", "file", ".png"],
      ["archive.tar.gz", "file", ".gz"],
      ["noext", "document", "document"],
      [".gitignore", "file", "file"],
      ["report.", "image", "image"],
      ["", "image", "image"],
    ])("labels %s as %s", (name, type, expected) => {
      expect(attachmentThumbLabel(state({ attachment: { name, type } }))).toBe(
        expected,
      );
    });
  });

  describe("triggerSuggestion", () => {
    const setup = ({
      isRunning = false,
      queue = false,
      isSendDisabled = false,
      text = "",
    } = {}) => {
      const append = vi.fn();
      const setText = vi.fn();
      const thread = {
        isSendDisabled,
        isRunning,
        capabilities: { queue },
        voice: undefined,
      };
      const composer = {
        text,
        runConfig: { custom: { model: "gpt-test" } },
      };
      const aui = {
        thread: { getState: () => thread, append },
        composer: { getState: () => composer, setText },
      } as unknown as Parameters<typeof triggerSuggestion>[0];
      return { append, setText, aui };
    };

    it("appends the prompt and clears the composer when sending now", () => {
      const { append, setText, aui } = setup();

      triggerSuggestion(aui, {
        prompt: "Hello",
        custom: { labId: "lab-3" },
        send: true,
      });

      expect(append).toHaveBeenCalledWith({
        content: [{ type: "text", text: "Hello" }],
        runConfig: { custom: { model: "gpt-test" } },
        metadata: { custom: { labId: "lab-3" } },
      });
      expect(setText).toHaveBeenCalledWith("");
    });

    it("keeps the draft when sending now with clearComposer false", () => {
      const { append, setText, aui } = setup({ text: "my draft" });

      triggerSuggestion(aui, {
        prompt: "Hello",
        send: true,
        clearComposer: false,
      });

      expect(append).toHaveBeenCalledWith({
        content: [{ type: "text", text: "Hello" }],
        runConfig: { custom: { model: "gpt-test" } },
      });
      expect(setText).not.toHaveBeenCalled();
    });

    it("queues a send without clearing the draft", () => {
      const { append, setText, aui } = setup({
        isRunning: true,
        queue: true,
        text: "my draft",
      });

      triggerSuggestion(aui, { prompt: "Hello", send: true });

      expect(append).toHaveBeenCalledWith({
        content: [{ type: "text", text: "Hello" }],
        runConfig: { custom: { model: "gpt-test" } },
      });
      expect(setText).not.toHaveBeenCalled();
    });

    it("does nothing when sending is blocked", () => {
      const { append, setText, aui } = setup({
        isRunning: true,
        isSendDisabled: true,
        text: "my draft",
      });

      triggerSuggestion(aui, { prompt: "Hello", send: true });

      expect(append).not.toHaveBeenCalled();
      expect(setText).not.toHaveBeenCalled();
    });

    it("replaces the composer text when send is false", () => {
      const { append, setText, aui } = setup({
        isRunning: true,
        isSendDisabled: true,
        text: "my draft",
      });

      triggerSuggestion(aui, { prompt: "Hello" });

      expect(append).not.toHaveBeenCalled();
      expect(setText).toHaveBeenCalledWith("Hello");
    });

    it.each([
      ["my draft", "Hello", "my draft Hello"],
      ["my draft", "", "my draft"],
      ["", "Hello", "Hello"],
    ])("joins %s and %s with one separator", (text, prompt, expected) => {
      const { setText, aui } = setup({ text });

      triggerSuggestion(aui, { prompt, clearComposer: false });

      expect(setText).toHaveBeenCalledWith(expected);
    });
  });

  it("suggestionTriggerDisabled honors queue support and the runtime send policy", () => {
    const thread = {
      isDisabled: false,
      isSendDisabled: false,
      isRunning: true,
      capabilities: { queue: false },
    };
    expect(suggestionTriggerDisabled(state({ thread }), false)).toBe(false);
    expect(suggestionTriggerDisabled(state({ thread }), true)).toBe(true);
    expect(
      suggestionTriggerDisabled(
        state({ thread: { ...thread, capabilities: { queue: true } } }),
        true,
      ),
    ).toBe(false);
    expect(
      suggestionTriggerDisabled(
        state({
          thread: {
            ...thread,
            isSendDisabled: true,
            capabilities: { queue: true },
          },
        }),
        true,
      ),
    ).toBe(true);
  });

  it("suggestionTriggerDisabled respects the runtime send policy only for sends", () => {
    const thread = {
      isDisabled: false,
      isSendDisabled: true,
      isRunning: false,
      capabilities: { queue: false },
    };
    expect(suggestionTriggerDisabled(state({ thread }), true)).toBe(true);
    expect(suggestionTriggerDisabled(state({ thread }), false)).toBe(false);
    expect(
      suggestionTriggerDisabled(
        state({ thread: { ...thread, isSendDisabled: false } }),
        true,
      ),
    ).toBe(false);
  });

  it("does not require the current composer draft to be sendable", () => {
    expect(
      suggestionTriggerDisabled(
        state({
          composer: { canSend: false },
          thread: {
            isDisabled: false,
            isSendDisabled: false,
            isRunning: false,
            capabilities: { queue: false },
          },
        }),
        true,
      ),
    ).toBe(false);
  });

  it("suggestionTriggerDisabled follows canSendText instead of the run while a voice session is connected", () => {
    const thread = {
      isDisabled: false,
      isSendDisabled: false,
      isRunning: true,
      capabilities: { queue: false },
    };
    expect(
      suggestionTriggerDisabled(
        state({ thread: { ...thread, voice: { canSendText: true } } }),
        true,
      ),
    ).toBe(false);
    expect(
      suggestionTriggerDisabled(
        state({
          thread: {
            ...thread,
            isRunning: false,
            voice: { canSendText: false },
          },
        }),
        true,
      ),
    ).toBe(true);
    expect(
      suggestionTriggerDisabled(
        state({
          thread: {
            ...thread,
            isSendDisabled: true,
            voice: { canSendText: true },
          },
        }),
        true,
      ),
    ).toBe(true);
    expect(
      suggestionTriggerDisabled(
        state({ thread: { ...thread, voice: { canSendText: false } } }),
        false,
      ),
    ).toBe(false);
  });

  it("suggestionSendMode queues only a text run with queue support", () => {
    const idle = { isRunning: false, capabilities: { queue: false } };
    expect(suggestionSendMode(state(idle))).toBe("now");
    expect(suggestionSendMode(state({ ...idle, isRunning: true }))).toBe(
      "blocked",
    );
    expect(
      suggestionSendMode(
        state({ isRunning: true, capabilities: { queue: true } }),
      ),
    ).toBe("queued");
    expect(
      suggestionSendMode(
        state({
          isRunning: true,
          capabilities: { queue: true },
          voice: { canSendText: true },
        }),
      ),
    ).toBe("now");
    expect(
      suggestionSendMode(
        state({
          isRunning: false,
          capabilities: { queue: true },
          voice: { canSendText: false },
        }),
      ),
    ).toBe("blocked");
    expect(
      suggestionSendMode(
        state({
          ...idle,
          isSendDisabled: true,
        }),
      ),
    ).toBe("blocked");
  });
  it("composerCancelDisabled, composerInputDisabled, and actionBarEditDisabled mirror their fields", () => {
    expect(
      composerCancelDisabled(state({ composer: { canCancel: true } })),
    ).toBe(false);
    expect(
      composerCancelDisabled(state({ composer: { canCancel: false } })),
    ).toBe(true);

    const enabledThread = { isDisabled: false };
    expect(
      composerInputDisabled(state({ thread: enabledThread, composer: {} })),
    ).toBe(false);
    expect(
      composerInputDisabled(
        state({
          thread: enabledThread,
          composer: { dictation: { inputDisabled: true } },
        }),
      ),
    ).toBe(true);
    expect(
      composerInputDisabled(
        state({ thread: { isDisabled: true }, composer: {} }),
      ),
    ).toBe(true);

    const editable = { optional: { thread: { capabilities: { edit: true } } } };
    expect(
      actionBarEditDisabled(
        state({ ...editable, composer: { isEditing: false } }),
      ),
    ).toBe(false);
    expect(
      actionBarEditDisabled(
        state({
          optional: { thread: { capabilities: { edit: true }, voice: {} } },
          composer: { isEditing: false },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarEditDisabled(
        state({ ...editable, composer: { isEditing: true } }),
      ),
    ).toBe(true);
    expect(
      actionBarEditDisabled(
        state({
          optional: { thread: { capabilities: { edit: false } } },
          composer: { isEditing: false },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarEditDisabled(
        state({
          optional: { thread: undefined },
          composer: { isEditing: false },
        }),
      ),
    ).toBe(false);
    expect(
      actionBarEditDisabled(
        state({
          optional: { ...editable.optional, message: { submission: {} } },
          composer: { isEditing: false },
        }),
      ),
    ).toBe(true);
    expect(
      actionBarEditDisabled(
        state({
          optional: {
            ...editable.optional,
            message: { submission: undefined },
          },
          composer: { isEditing: false },
        }),
      ),
    ).toBe(false);
  });
});
