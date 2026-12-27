import { act, type JSXElementConstructor, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ActionBarCopy } from "./actionBar/ActionBarCopy";
import { ActionBarEdit } from "./actionBar/ActionBarEdit";
import { ActionBarFeedbackNegative } from "./actionBar/ActionBarFeedbackNegative";
import { ActionBarFeedbackPositive } from "./actionBar/ActionBarFeedbackPositive";
import { ActionBarReload } from "./actionBar/ActionBarReload";
import { ActionBarSpeak } from "./actionBar/ActionBarSpeak";
import { ActionBarStopSpeaking } from "./actionBar/ActionBarStopSpeaking";
import { AttachmentRemove } from "./attachment/AttachmentRemove";
import { BranchPickerNext } from "./branchPicker/BranchPickerNext";
import { BranchPickerPrevious } from "./branchPicker/BranchPickerPrevious";
import { ChainOfThoughtAccordionTrigger } from "./chainOfThought/ChainOfThoughtAccordionTrigger";
import { ComposerAddAttachment } from "./composer/ComposerAddAttachment";
import { ComposerCancel } from "./composer/ComposerCancel";
import { ComposerQuoteDismiss } from "./composer/ComposerQuoteDismiss";
import { ComposerSend } from "./composer/ComposerSend";
import { QueueItemRemove } from "./queueItem/QueueItemRemove";
import { QueueItemSteer } from "./queueItem/QueueItemSteer";
import { SuggestionTrigger } from "./suggestion/SuggestionTrigger";
import { ThreadSuggestion } from "./thread/ThreadSuggestion";
import { ThreadListNew } from "./threadList/ThreadListNew";
import { ThreadListItemArchive } from "./threadListItem/ThreadListItemArchive";
import { ThreadListItemDelete } from "./threadListItem/ThreadListItemDelete";
import { ThreadListItemTrigger } from "./threadListItem/ThreadListItemTrigger";
import { ThreadListItemUnarchive } from "./threadListItem/ThreadListItemUnarchive";

vi.mock("@assistant-ui/store", () => ({
  useAui: () => ({
    attachment: { remove: vi.fn() },
    chainOfThought: { setCollapsed: vi.fn() },
    composer: { setQuote: vi.fn() },
    queueItem: { remove: vi.fn(), steer: vi.fn() },
  }),
  useAuiState: <T,>(
    selector: (s: {
      suggestion: { prompt: string };
      chainOfThought: { collapsed: boolean };
      threads: { newThreadId: string | null; mainThreadId: string };
      threadListItem: { id: string };
    }) => T,
  ) =>
    selector({
      suggestion: { prompt: "p" },
      chainOfThought: { collapsed: false },
      threads: { newThreadId: null, mainThreadId: "main" },
      threadListItem: { id: "thread" },
    }),
}));

vi.mock("@assistant-ui/core/react", () => ({
  useActionBarCopy: () => ({
    copy: vi.fn(),
    disabled: false,
    isCopied: false,
  }),
  useActionBarEdit: () => ({ edit: vi.fn(), disabled: false }),
  useActionBarFeedbackNegative: () => ({
    submit: vi.fn(),
    isSubmitted: false,
  }),
  useActionBarFeedbackPositive: () => ({
    submit: vi.fn(),
    isSubmitted: false,
  }),
  useActionBarReload: () => ({ reload: vi.fn(), disabled: false }),
  useActionBarSpeak: () => ({ speak: vi.fn(), disabled: false }),
  useActionBarStopSpeaking: () => ({ stopSpeaking: vi.fn(), disabled: false }),
  useBranchPickerNext: () => ({ next: vi.fn(), disabled: false }),
  useBranchPickerPrevious: () => ({ previous: vi.fn(), disabled: false }),
  useComposerAddAttachment: () => ({ disabled: false }),
  useComposerCancel: () => ({ cancel: vi.fn(), disabled: false }),
  useComposerSend: () => ({ send: vi.fn(), disabled: false }),
  useSuggestionTrigger: () => ({ trigger: vi.fn(), disabled: false }),
  useThreadListNew: () => ({ switchToNewThread: vi.fn() }),
  useThreadListItemArchive: () => ({ archive: vi.fn() }),
  useThreadListItemDelete: () => ({ delete: vi.fn() }),
  useThreadListItemTrigger: () => ({ switchTo: vi.fn() }),
  useThreadListItemUnarchive: () => ({ unarchive: vi.fn() }),
}));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

declare global {
  interface ImportMeta {
    glob(
      pattern: string,
      options: { query: "?raw"; eager: true; import: "default" },
    ): Record<string, string>;
  }
}

type Extra = { accessibilityRole?: "link" | undefined };

const actionable: Record<
  string,
  JSXElementConstructor<Extra & { testID: string; children: string }>
> = {
  ActionBarCopy,
  ActionBarEdit,
  ActionBarFeedbackNegative,
  ActionBarFeedbackPositive,
  ActionBarReload,
  ActionBarSpeak,
  ActionBarStopSpeaking,
  AttachmentRemove,
  BranchPickerNext,
  BranchPickerPrevious,
  ChainOfThoughtAccordionTrigger,
  ComposerAddAttachment,
  ComposerCancel,
  ComposerSend,
  ComposerQuoteDismiss,
  QueueItemRemove,
  QueueItemSteer,
  SuggestionTrigger,
  ThreadSuggestion: (props) => <ThreadSuggestion prompt="p" {...props} />,
  ThreadListNew,
  ThreadListItemArchive,
  ThreadListItemDelete,
  ThreadListItemTrigger,
  ThreadListItemUnarchive,
};

describe("react-native primitive accessibility roles", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  const mount = async (node: ReactNode) => {
    await act(async () => {
      root.render(node);
    });
    const el = container.querySelector('[data-testid="t"]');
    expect(el).not.toBeNull();
    return el as HTMLElement;
  };

  it("gives every Pressable primitive in the package a button role", () => {
    const wrappers = Object.entries(
      import.meta.glob("./**/*.tsx", {
        query: "?raw",
        eager: true,
        import: "default",
      }),
    ).filter(
      ([file, source]) =>
        !file.endsWith(".test.tsx") &&
        /<(?:Primitive\.)?Pressable\b/.test(source),
    );

    expect(
      wrappers
        .filter(([, source]) => !source.includes('accessibilityRole="button"'))
        .map(([file]) => file),
    ).toEqual([]);

    expect(
      wrappers.map(([file]) => file.replace(/^.*\/|\.tsx$/g, "")).sort(),
    ).toEqual(Object.keys(actionable).sort());
  });

  for (const [name, Component] of Object.entries(actionable)) {
    const render = (extra: Extra) => (
      <Component testID="t" {...extra}>
        x
      </Component>
    );

    it(`${name} defaults its accessibilityRole to button`, async () => {
      const el = await mount(render({}));
      expect(el.getAttribute("role")).toBe("button");
    });

    it(`${name} lets the caller override the role`, async () => {
      const el = await mount(render({ accessibilityRole: "link" }));
      expect(el.getAttribute("role")).toBe("link");
    });
  }
});
