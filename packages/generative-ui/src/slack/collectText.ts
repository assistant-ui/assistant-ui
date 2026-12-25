import { MAX_TRAVERSAL_DEPTH } from "../convert/boundSpec";
import type { NormalizedUIElement, NormalizedUINode } from "../ir";

const NUMERIC_TEXT_PROPS: ReadonlyMap<string, readonly string[]> = new Map([
  ["Text", ["value"]],
  ["Caption", ["value"]],
  ["Badge", ["value"]],
  ["Fact", ["value", "label"]],
  ["Header", ["text"]],
  ["Alert", ["title", "description"]],
  ["Card", ["title"]],
  ["Checkbox", ["label"]],
  ["Button", ["label"]],
]);

export const collectText = (
  node: NormalizedUINode | undefined,
  depth: number,
): string[] => {
  if (node === undefined || node === null || depth > MAX_TRAVERSAL_DEPTH) {
    return [];
  }
  if (typeof node === "string" || typeof node === "number") {
    return [String(node)];
  }
  if (Array.isArray(node)) {
    return node.flatMap((child) => collectText(child, depth + 1));
  }
  const element = node as NormalizedUIElement;
  const own = ["text", "value", "label", "title", "description"]
    .map((key) => {
      const value = element.props[key];
      return typeof value === "number" &&
        Number.isFinite(value) &&
        NUMERIC_TEXT_PROPS.get(element.type)?.includes(key)
        ? String(value)
        : value;
    })
    .filter((value): value is string => typeof value === "string");
  return [...own, ...collectText(element.children, depth + 1)];
};
