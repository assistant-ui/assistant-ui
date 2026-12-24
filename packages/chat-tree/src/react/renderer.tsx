"use client";

import { tokenRuns, TOKEN_CLASSES } from "@assistant-ui/trajectory/tree";
import type { Element, Text } from "hast";
import { useMemo, type ReactNode } from "react";
import {
  TreeRenderer,
  type TreeComponents,
  type TreeRendererProps,
} from "react-unist-statepatch";
import {
  hastComponents,
  hastNameOf,
  hastPropsOf,
} from "react-unist-statepatch/hast";
import type { Node, Parent } from "unist";

/** Experimental: any release can change it. */
export type ChatTreeRendererProps = Omit<
  TreeRendererProps,
  "nameOf" | "propsOf"
>;

const DEFAULT_DEEP = ["code"];

/**
 * `TreeRenderer` set up for the chat tree: hast by tag name, every other node
 * by type (`message`, `tool-call`), the safe tags drawn as themselves, and
 * code colored by its `data.tokens`. `deep` defaults to `["code"]`.
 *
 * Experimental: any release can change it.
 */
export function ChatTreeRenderer({
  components,
  deep = DEFAULT_DEEP,
  ...props
}: ChatTreeRendererProps) {
  const all = useMemo<TreeComponents>(
    () => ({ ...hastComponents, code: CodeTokens, ...components }),
    [components],
  );
  return (
    <TreeRenderer
      {...props}
      components={all}
      deep={deep}
      nameOf={hastNameOf}
      propsOf={hastPropsOf}
    />
  );
}

/**
 * A code element's text, colored by its `data.tokens`: each token class as `--aui-tok-<class>`, github-light and dimmed by default.
 *
 * Experimental: any release can change it.
 */
export function CodeTokens({
  node,
  children: _,
  ...props
}: { node: Element; children?: ReactNode } & Record<string, unknown>) {
  const text = textOf(node);
  const tokens = node.data?.tokens;
  if (!tokens?.length) return <code {...props}>{text}</code>;
  const out: ReactNode[] = [];
  let at = 0;
  for (const [start, end, cls] of tokenRuns(tokens)) {
    if (start > at) out.push(text.slice(at, start));
    const [name, light, dark] = TOKEN_CLASSES[cls] ?? TOKEN_CLASSES[0]!;
    out.push(
      <span
        key={start}
        style={{
          color: `var(--aui-tok-${name}, light-dark(${light}, ${dark}))`,
        }}
      >
        {text.slice(start, end)}
      </span>,
    );
    at = end;
  }
  if (at < text.length) out.push(text.slice(at));
  return <code {...props}>{out}</code>;
}

function textOf(node: Node): string {
  if (node.type === "text") return (node as Text).value;
  const children = (node as Partial<Parent>).children;
  return Array.isArray(children) ? children.map(textOf).join("") : "";
}
