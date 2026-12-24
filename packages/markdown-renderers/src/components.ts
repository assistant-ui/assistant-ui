import type { MarkdownNode } from "@assistant-ui/markdown";

export type RenderedNode = Exclude<
  MarkdownNode,
  { type: "root" | "tableRow" | "tableCell" }
>;

export const isSameComponents = <T extends object>(a: T, b: T) => {
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const keys = Object.getOwnPropertyNames(a) as (keyof T)[];
  return (
    keys.length === Object.getOwnPropertyNames(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && a[key] === b[key])
  );
};
