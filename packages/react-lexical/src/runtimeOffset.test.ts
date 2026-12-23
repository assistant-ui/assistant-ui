import { describe, expect, it } from "vitest";
import {
  $applyNodeReplacement,
  $createLineBreakNode,
  $createParagraphNode,
  $createRangeSelection,
  $createTextNode,
  $getRoot,
  $setSelection,
  createEditor,
  ElementNode,
  type NodeKey,
  type SerializedElementNode,
  type Spread,
} from "lexical";
import { $getCollapsedRuntimeOffset } from "./runtimeOffset";
import { $createDirectiveNode, DirectiveNode } from "./nodes/DirectiveNode";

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
    return document.createElement("span");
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

describe("collapsed runtime offsets", () => {
  it("uses serialized child lengths and one newline between paragraphs", () => {
    const editor = createEditor({
      nodes: [DirectiveNode],
      onError: (error) => {
        throw error;
      },
    });
    editor.update(
      () => {
        const directive = $createDirectiveNode({
          id: "alice",
          type: "user",
          label: "Alice",
        });
        const paragraph = $createParagraphNode().append(
          $createTextNode("hi"),
          $createLineBreakNode(),
          directive,
        );
        const lastText = $createTextNode("tail");
        $getRoot().append(
          $createParagraphNode(),
          paragraph,
          $createParagraphNode().append(lastText),
        );
        const prefixLength = 1;
        for (const [childIndex, offset] of [
          [0, prefixLength],
          [1, prefixLength + 2],
          [2, prefixLength + 3],
          [3, prefixLength + 3 + directive.getTextContent().length],
        ] as const) {
          const selection = $createRangeSelection();
          selection.anchor.set(paragraph.getKey(), childIndex, "element");
          selection.focus.set(paragraph.getKey(), childIndex, "element");
          $setSelection(selection);
          expect($getCollapsedRuntimeOffset()).toBe(offset);
        }
        lastText.select(2, 2);
        expect($getCollapsedRuntimeOffset()).toBe(
          prefixLength + 3 + directive.getTextContent().length + 1 + 2,
        );
        lastText.select(0, 2);
        expect($getCollapsedRuntimeOffset()).toBeUndefined();
        $setSelection(null);
        expect($getCollapsedRuntimeOffset()).toBeUndefined();
      },
      { discrete: true },
    );
  });

  it("reports offsets for carets inside nested inline elements", () => {
    const editor = createEditor({
      nodes: [InlineElementNode],
      onError: (error) => {
        throw error;
      },
    });
    editor.update(
      () => {
        const innerText = $createTextNode("cd");
        const nestedText = $createTextNode("e");
        const inline = $createInlineElementNode().append(
          innerText,
          $createInlineElementNode().append(nestedText),
        );
        $getRoot().append(
          $createParagraphNode().append(
            $createTextNode("ab"),
            inline,
            $createTextNode("f"),
          ),
        );

        innerText.select(1, 1);
        expect($getCollapsedRuntimeOffset()).toBe(3);

        nestedText.select(1, 1);
        expect($getCollapsedRuntimeOffset()).toBe(5);

        const elementSelection = $createRangeSelection();
        elementSelection.anchor.set(inline.getKey(), 1, "element");
        elementSelection.focus.set(inline.getKey(), 1, "element");
        $setSelection(elementSelection);
        expect($getCollapsedRuntimeOffset()).toBe(4);
      },
      { discrete: true },
    );
  });
});
