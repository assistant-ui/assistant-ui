import type { MarkdownNode } from "./ast";

export type RenderedNode = Exclude<
  MarkdownNode,
  { type: "root" | "tableRow" | "tableCell" }
>;

export const isSameComponents = <T extends object>(a: T, b: T) => {
  const keys = Object.keys(a) as (keyof T)[];
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && a[key] === b[key])
  );
};
