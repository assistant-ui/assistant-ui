// Any hast as the closed part of it a transcript draws (safe-hast.ts): the one place a stranger's words become elements.
import type { Element, Root, RootContent } from "hast";
import {
  SAFE_TAGS,
  safeUrl,
  type SafeElement,
  type SafeHast,
  type SafeNode,
} from "../safe-hast.ts";

/** How deep elements nest; what is deeper is its text. */
const MAX_DEPTH = 60;
const LANGUAGE = /^language-[\w+#.-]+$/;
const ALIGNS = new Set<unknown>(["left", "center", "right"]);

const text = (value: string): SafeNode[] =>
  value ? [{ type: "text", value }] : [];

/** What stands for a checkbox, or for a picture. */
function wordsOf({ tagName, properties }: Element): string | undefined {
  if (tagName === "input") return properties["checked"] ? "☑" : "☐";
  if (tagName !== "img") return undefined;
  const { alt, src } = properties;
  return String(alt ?? "") || (safeUrl(String(src ?? "")) ?? "");
}

function textIn(node: RootContent): string {
  if ("value" in node) return node.type === "comment" ? "" : node.value;
  if (node.type !== "element") return "";
  return wordsOf(node) ?? node.children.map(textIn).join("");
}

function propertiesOf({ tagName, properties }: Element): object {
  if (tagName === "ol" && Number.isSafeInteger(properties["start"]))
    return { start: properties["start"] };
  if ((tagName === "th" || tagName === "td") && ALIGNS.has(properties["align"]))
    return { align: properties["align"] };
  const { className } = properties;
  const language =
    tagName === "code" && Array.isArray(className)
      ? className.find((name) => LANGUAGE.test(String(name)))
      : undefined;
  return language === undefined ? {} : { className: [language] };
}

function nodesOf(
  node: RootContent,
  depth: number,
  isInLink: boolean,
): SafeNode[] {
  // Raw HTML is what somebody wrote, never markup.
  if (node.type === "text" || node.type === ("raw" as string))
    return text((node as { value: string }).value);
  if (node.type !== "element") return [];
  if (depth >= MAX_DEPTH) return text(textIn(node));
  const { tagName, properties } = node;
  const label = text(wordsOf(node) ?? "");
  if (tagName === "input") return label;
  if (tagName === "img") {
    // Loading a picture would tell its author who reads this.
    const href = safeUrl(String(properties["src"] ?? ""));
    return href === undefined || isInLink
      ? label
      : [
          {
            type: "element",
            tagName: "a",
            properties: { href },
            children: label,
          },
        ];
  }
  const href =
    tagName === "a" && !isInLink
      ? safeUrl(String(properties["href"] ?? ""))
      : undefined;
  const children = node.children.flatMap((child) =>
    nodesOf(child, depth + 1, isInLink || href !== undefined),
  );
  if (href !== undefined)
    return [{ type: "element", tagName: "a", properties: { href }, children }];
  if (tagName === "a" || !SAFE_TAGS.has(tagName)) return children;
  return [
    {
      type: "element",
      tagName,
      properties: propertiesOf(node),
      children,
    } as SafeElement,
  ];
}

export const toSafeHast = (root: Root): SafeHast => ({
  type: "root",
  children: root.children.flatMap((node) => nodesOf(node, 0, false)),
});
