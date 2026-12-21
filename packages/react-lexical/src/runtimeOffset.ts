import {
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  type ElementNode,
  type LexicalNode,
  type PointType,
} from "lexical";

function $getOffsetWithinElement(
  element: ElementNode,
  anchor: PointType,
): number | undefined {
  const children = element.getChildren();
  if (anchor.type === "element" && anchor.key === element.getKey()) {
    let offset = 0;
    const childIndex = Math.min(anchor.offset, children.length);
    for (let c = 0; c < childIndex; c++) {
      offset += children[c]!.getTextContent().length;
    }
    return offset;
  }
  let offset = 0;
  for (const child of children) {
    if ($isElementNode(child) && child.isInline()) {
      const nested = $getOffsetWithinElement(child, anchor);
      if (nested !== undefined) return offset + nested;
    } else if (anchor.key === child.getKey()) {
      return offset + (anchor.type === "text" ? anchor.offset : 0);
    }
    offset += child.getTextContent().length;
  }
  return undefined;
}

function getChildrenTextLength(children: readonly LexicalNode[]): number {
  let length = 0;
  for (const child of children) {
    length += child.getTextContent().length;
  }
  return length;
}

export function $getCollapsedRuntimeOffset(): number | undefined {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
    return undefined;
  }
  const anchor = selection.anchor;
  let offset = 0;
  const paragraphs = $getRoot().getChildren();
  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i];
    if (!$isElementNode(paragraph)) continue;
    const within = $getOffsetWithinElement(paragraph, anchor);
    if (within !== undefined) return offset + within;
    offset += getChildrenTextLength(paragraph.getChildren());
    if (i < paragraphs.length - 1) offset += 1;
  }
  return undefined;
}
