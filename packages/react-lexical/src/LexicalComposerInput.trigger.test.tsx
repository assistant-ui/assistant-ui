/**
 * @vitest-environment jsdom
 */
import { act, useEffect, type FC } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  type RangeSelection,
  type LexicalEditor,
} from "lexical";
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  useLocalRuntime,
  type AssistantRuntime,
  type ChatModelAdapter,
} from "@assistant-ui/react";
import type {
  Unstable_DirectiveFormatter,
  Unstable_TriggerAdapter,
  Unstable_TriggerItem,
} from "@assistant-ui/core";
import { unstable_defaultDirectiveFormatter } from "@assistant-ui/core";
import { LexicalComposerInput } from "./LexicalComposerInput";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const { emitLegacyAriaExpanded } = vi.hoisted(() => ({
  emitLegacyAriaExpanded: { current: false },
}));

vi.mock("@assistant-ui/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@assistant-ui/react")>();
  return {
    ...actual,
    unstable_useTriggerPopoverAriaProps: () => {
      const current = actual.unstable_useTriggerPopoverAriaProps();
      return emitLegacyAriaExpanded.current && "aria-controls" in current
        ? { ...current, "aria-expanded": true }
        : current;
    },
  };
});

const noOpAdapter: ChatModelAdapter = {
  async *run() {},
};

const weather: Unstable_TriggerItem = {
  id: "get_weather",
  type: "tool",
  label: "Weather",
};

const triggerAdapter: Unstable_TriggerAdapter = {
  categories: () => [],
  categoryItems: () => [],
  search: () => [weather],
};

describe("LexicalComposerInput directive triggers", () => {
  let container: HTMLDivElement;
  let root: Root;
  let editor: LexicalEditor;
  let runtime: AssistantRuntime;
  let textSeenBy: Record<string, string>;
  // The runtime state updates synchronously; useAui snapshots wait for React.
  const composerText = () => runtime.thread.composer.getState().text;

  const EditorProbe: FC = () => {
    const [lexicalEditor] = useLexicalComposerContext();
    useEffect(() => {
      editor = lexicalEditor;
    }, [lexicalEditor]);
    return null;
  };

  const Composer: FC = () => (
    <ComposerPrimitive.TriggerPopoverRoot>
      <ComposerPrimitive.Root>
        <LexicalComposerInput
          aria-label="Message"
          directivePluginProps={{
            onDirectiveSelect: () => {
              textSeenBy.onDirectiveSelect = composerText();
            },
          }}
        >
          <EditorProbe />
        </LexicalComposerInput>
        <ComposerPrimitive.TriggerPopover char="@" adapter={triggerAdapter}>
          <ComposerPrimitive.TriggerPopover.Directive
            onInserted={() => {
              textSeenBy.onInserted = composerText();
            }}
          />
          <ComposerPrimitive.TriggerPopoverItems>
            {(items) =>
              items.map((item) => (
                <ComposerPrimitive.TriggerPopoverItem key={item.id} item={item}>
                  {item.label}
                </ComposerPrimitive.TriggerPopoverItem>
              ))
            }
          </ComposerPrimitive.TriggerPopoverItems>
        </ComposerPrimitive.TriggerPopover>
      </ComposerPrimitive.Root>
    </ComposerPrimitive.TriggerPopoverRoot>
  );

  const App: FC = () => {
    runtime = useLocalRuntime(noOpAdapter);
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <Composer />
      </AssistantRuntimeProvider>
    );
  };

  beforeEach(async () => {
    textSeenBy = {};
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });
  });

  afterEach(async () => {
    emitLegacyAriaExpanded.current = false;
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it.each([
    [
      "clicking an option",
      (container: HTMLElement) => {
        const option = Array.from(
          container.querySelectorAll<HTMLElement>('[role="option"]'),
        ).find((element) => element.textContent === "Weather");
        option!.click();
      },
    ],
    [
      "pressing Enter",
      (container: HTMLElement) => {
        container
          .querySelector('[role="textbox"][aria-label="Message"]')!
          .dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              bubbles: true,
              cancelable: true,
            }),
          );
      },
    ],
  ])(
    "reports the insertion after the composer text holds the directive when %s",
    async (_, select) => {
      await act(async () => {
        editor.update(() => {
          const text = $createTextNode("ask @wea");
          $getRoot().clear().append($createParagraphNode().append(text));
          text.select();
        });
      });

      await act(async () => {
        select(container);
      });

      const expected = "ask :tool[Weather]{name=get_weather} ";
      expect(textSeenBy).toEqual({
        onInserted: expected,
        onDirectiveSelect: expected,
      });
    },
  );

  it("points the textbox at the open popover and clears it when the trigger goes away", async () => {
    const textbox = () => container.querySelector('[aria-label="Message"]')!;
    expect(textbox().getAttribute("role")).toBe("textbox");
    expect(textbox().hasAttribute("aria-controls")).toBe(false);

    await act(async () => {
      editor.update(() => {
        const text = $createTextNode("ask @wea");
        $getRoot().clear().append($createParagraphNode().append(text));
        text.select();
      });
    });

    const listbox = container.querySelector('[role="listbox"]')!;
    expect(listbox).not.toBeNull();
    expect(textbox().getAttribute("role")).toBe("textbox");
    expect(textbox().getAttribute("aria-controls")).toBe(listbox.id);
    expect(textbox().getAttribute("aria-haspopup")).toBe("listbox");
    expect(textbox().hasAttribute("aria-expanded")).toBe(false);
    const activeId = textbox().getAttribute("aria-activedescendant")!;
    expect(listbox.querySelector(`[id="${activeId}"]`)).not.toBeNull();

    await act(async () => {
      editor.update(() => {
        $getRoot().clear().append($createParagraphNode());
      });
    });

    expect(textbox().hasAttribute("aria-controls")).toBe(false);
    expect(textbox().hasAttribute("aria-haspopup")).toBe(false);
    expect(textbox().hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("drops aria-expanded when a legacy @assistant-ui/react peer emits it", async () => {
    emitLegacyAriaExpanded.current = true;

    await act(async () => {
      editor.update(() => {
        const text = $createTextNode("ask @wea");
        $getRoot().clear().append($createParagraphNode().append(text));
        text.select();
      });
    });

    const textbox = container.querySelector('[aria-label="Message"]')!;
    const listbox = container.querySelector('[role="listbox"]')!;
    expect(listbox).not.toBeNull();
    expect(textbox.hasAttribute("aria-expanded")).toBe(false);
    expect(textbox.getAttribute("aria-controls")).toBe(listbox.id);
    expect(textbox.getAttribute("aria-haspopup")).toBe("listbox");
    expect(textbox.getAttribute("aria-activedescendant")).toBeTruthy();
  });

  it("reports nothing when the matched text is gone before the directive is inserted", async () => {
    await act(async () => {
      editor.update(() => {
        const text = $createTextNode("ask @wea");
        $getRoot().clear().append($createParagraphNode().append(text));
        text.select();
      });
    });

    await act(async () => {
      editor.update(() => {
        $getRoot().clear().append($createParagraphNode());
      });
      Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'))
        .find((element) => element.textContent === "Weather")!
        .click();
    });

    expect(textSeenBy).toEqual({});
  });

  it.each([
    {
      name: "inserts a space when the match ends the text",
      input: "ask @wea",
      expectedText: "ask :tool[Weather]{name=get_weather} ",
      caretNodeText: " ",
    },
    {
      name: "reuses an existing space after the match",
      input: "ask @wea now",
      expectedText: "ask :tool[Weather]{name=get_weather} now",
      caretNodeText: " now",
    },
    {
      name: "adds a space when the following text does not start with one",
      input: "ask @wea,",
      expectedText: "ask :tool[Weather]{name=get_weather} ,",
      caretNodeText: " ,",
    },
  ])("$name and places the caret after the space", async (c) => {
    await act(async () => {
      editor.update(() => {
        const text = $createTextNode(c.input);
        $getRoot().clear().append($createParagraphNode().append(text));
        text.select(8, 8);
      });
    });

    await act(async () => {
      Array.from(container.querySelectorAll<HTMLElement>('[role="option"]'))
        .find((element) => element.textContent === "Weather")!
        .click();
    });

    expect(composerText()).toBe(c.expectedText);
    editor.read(() => {
      const selection = $getSelection();
      expect($isRangeSelection(selection)).toBe(true);
      const range = selection as RangeSelection;
      expect(range.isCollapsed()).toBe(true);
      const anchor = range.anchor;
      expect(anchor.getNode().getTextContent()).toBe(c.caretNodeText);
      expect(anchor.offset).toBe(1);
    });
  });

  it("lets a registered trigger formatter take precedence over the default formatter when formatter prop is omitted", async () => {
    const customFormatter: Unstable_DirectiveFormatter = {
      serialize: (item) => unstable_defaultDirectiveFormatter.serialize(item),
      parse: (text) =>
        unstable_defaultDirectiveFormatter
          .parse(text)
          .map((segment) =>
            segment.kind === "mention"
              ? { ...segment, label: `Custom ${segment.label}` }
              : segment,
          ),
    };

    const customContainer = document.createElement("div");
    document.body.appendChild(customContainer);
    const customRoot = createRoot(customContainer);
    let customRuntime!: AssistantRuntime;

    const CustomApp: FC = () => {
      customRuntime = useLocalRuntime(noOpAdapter);
      return (
        <AssistantRuntimeProvider runtime={customRuntime}>
          <ComposerPrimitive.TriggerPopoverRoot>
            <ComposerPrimitive.Root>
              <LexicalComposerInput aria-label="Message" />
              <ComposerPrimitive.TriggerPopover
                char="@"
                adapter={triggerAdapter}
              >
                <ComposerPrimitive.TriggerPopover.Directive
                  formatter={customFormatter}
                />
              </ComposerPrimitive.TriggerPopover>
            </ComposerPrimitive.Root>
          </ComposerPrimitive.TriggerPopoverRoot>
        </AssistantRuntimeProvider>
      );
    };

    try {
      await act(async () => {
        customRoot.render(<CustomApp />);
      });

      await act(async () => {
        customRuntime.thread.composer.setText(
          "ask :tool[Weather]{name=get_weather}",
        );
      });

      expect(customContainer.textContent).toContain("Custom Weather");
    } finally {
      await act(async () => {
        customRoot.unmount();
      });
      customContainer.remove();
    }
  });
});
