/** @vitest-environment jsdom */
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $applyNodeReplacement,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  defineExtension,
  ElementNode,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedElementNode,
  type Spread,
} from "lexical";
import { LexicalComposerInput } from "./LexicalComposerInput";

const { registry, aui } = vi.hoisted(() => ({
  registry: {
    getPlugins: () => [
      { setCursorPosition: () => {}, handleKeyDown: () => false },
    ],
    registerInput: () => () => {},
  },
  aui: {
    composer: {
      setText: () => {},
      getState: () => ({ text: "", type: "thread", canCancel: false }),
      cancel: () => {},
      send: () => {},
    },
    thread: {
      getState: () => ({
        isDisabled: false,
        isRunning: false,
        capabilities: { queue: false },
        voice: undefined,
      }),
    },
    on: () => () => {},
    subscribe: () => () => {},
  },
}));

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => aui,
  useAuiState: () => false,
}));

vi.mock("@assistant-ui/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@assistant-ui/react")>();
  return {
    ...actual,
    INTERNAL: {
      ...actual.INTERNAL,
      useComposerInputPluginRegistryOptional: () => registry,
    },
  };
});

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

type SerializedInlineElementNode = Spread<
  { type: "test-inline" },
  SerializedElementNode
>;

class InlineElementNode extends ElementNode {
  static override getType(): string {
    return "test-inline";
  }

  static override clone(node: InlineElementNode): InlineElementNode {
    return new InlineElementNode(node.__key);
  }

  constructor(key?: NodeKey) {
    super(key);
  }

  override createDOM(): HTMLElement {
    const element = document.createElement("span");
    element.className = "test-inline";
    return element;
  }

  override updateDOM(): boolean {
    return false;
  }

  override isInline(): boolean {
    return true;
  }

  override canInsertTextBefore(): boolean {
    return true;
  }

  override canInsertTextAfter(): boolean {
    return true;
  }

  static override importJSON(): InlineElementNode {
    return $createInlineElementNode();
  }

  override exportJSON(): SerializedInlineElementNode {
    return {
      ...super.exportJSON(),
      type: "test-inline",
      version: 1,
    };
  }
}

function $createInlineElementNode(): InlineElementNode {
  return $applyNodeReplacement(new InlineElementNode());
}

function $isInlineElementNode(
  node: LexicalNode | null | undefined,
): node is InlineElementNode {
  return node instanceof InlineElementNode;
}

const inlineExtension = defineExtension({
  name: "test-inline-extension",
  nodes: [InlineElementNode],
});

function EditorProbe({
  onEditor,
}: {
  onEditor: (editor: LexicalEditor) => void;
}) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => onEditor(editor), [editor, onEditor]);
  return null;
}

describe("LexicalComposerInput extensions", () => {
  let container: HTMLDivElement;
  let root: Root;
  let editor: LexicalEditor;

  const renderInput = (extensions: (typeof inlineExtension)[] | undefined) =>
    root.render(
      <LexicalComposerInput extensions={extensions}>
        <EditorProbe
          onEditor={(value) => {
            editor = value;
          }}
        />
      </LexicalComposerInput>,
    );

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("registers nodes from extensions so they render and hold text", async () => {
    await act(async () => {
      renderInput([inlineExtension]);
    });

    await act(async () => {
      editor.update(
        () => {
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createTextNode("see "),
                $createInlineElementNode().append(
                  $createTextNode("example.com"),
                ),
              ),
            );
        },
        { discrete: true },
      );
    });

    expect(
      editor.getEditorState().read(() => {
        const paragraph = $getRoot().getFirstChild();
        if (!$isElementNode(paragraph)) throw new Error("Expected paragraph");
        const inline = paragraph.getChildAtIndex(1);
        return $isInlineElementNode(inline) ? inline.getTextContent() : null;
      }),
    ).toBe("example.com");
    expect(container.querySelector(".test-inline")?.textContent).toBe(
      "example.com",
    );
  });

  it("does not recreate the editor when an inline extensions array changes identity", async () => {
    await act(async () => {
      renderInput([inlineExtension]);
    });
    const firstEditor = editor;

    await act(async () => {
      editor.update(
        () => {
          $getRoot()
            .clear()
            .append($createParagraphNode().append($createTextNode("draft")));
        },
        { discrete: true },
      );
    });

    await act(async () => {
      renderInput([inlineExtension]);
    });

    expect(editor).toBe(firstEditor);
    expect(
      editor.getEditorState().read(() => $getRoot().getTextContent()),
    ).toBe("draft");
  });

  it("applies new extensions after a keyed remount", async () => {
    const renderKeyed = (
      key: string,
      extensions: (typeof inlineExtension)[] | undefined,
    ) =>
      root.render(
        <LexicalComposerInput key={key} extensions={extensions}>
          <EditorProbe
            onEditor={(value) => {
              editor = value;
            }}
          />
        </LexicalComposerInput>,
      );

    await act(async () => {
      renderKeyed("without-inline", []);
    });
    const firstEditor = editor;

    await act(async () => {
      renderKeyed("with-inline", [inlineExtension]);
    });

    expect(editor).not.toBe(firstEditor);
    await act(async () => {
      editor.update(
        () => {
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createInlineElementNode().append(
                  $createTextNode("example.com"),
                ),
              ),
            );
        },
        { discrete: true },
      );
    });
    expect(
      editor.getEditorState().read(() => {
        const paragraph = $getRoot().getFirstChild();
        if (!$isElementNode(paragraph)) throw new Error("Expected paragraph");
        const inline = paragraph.getFirstChild();
        return $isInlineElementNode(inline) ? inline.getTextContent() : null;
      }),
    ).toBe("example.com");
    expect(container.querySelector(".test-inline")?.textContent).toBe(
      "example.com",
    );
  });

  it("captures extensions on mount only, so a changed prop needs a remount", async () => {
    await act(async () => {
      renderInput([inlineExtension]);
    });
    const firstEditor = editor;

    await act(async () => {
      renderInput([]);
    });

    expect(editor).toBe(firstEditor);
    await act(async () => {
      editor.update(
        () => {
          $getRoot()
            .clear()
            .append(
              $createParagraphNode().append(
                $createInlineElementNode().append($createTextNode("kept")),
              ),
            );
        },
        { discrete: true },
      );
    });
    expect(
      editor.getEditorState().read(() => $getRoot().getTextContent()),
    ).toBe("kept");
  });
});
