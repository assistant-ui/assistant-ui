"use client";

import { type ComponentType, type ReactNode, useState } from "react";
import { isSameComponents, type RenderedNode } from "../components";
import { createMarkdownSession } from "@assistant-ui/markdown";

export type MarkdownComponentProps<
  Type extends RenderedNode["type"] = RenderedNode["type"],
> = {
  node: Extract<RenderedNode, { type: Type }>;
  /** The node's children, rendered; a leaf node has none. */
  children?: ReactNode;
};

/** Replaces how a node type renders; a table's component receives its rendered head and body. */
export type MarkdownComponents = {
  [Type in RenderedNode["type"]]?:
    | ComponentType<MarkdownComponentProps<Type>>
    | undefined;
};

export type MarkdownProps = {
  /** The markdown source; while it streams, each update reparses only the blocks that can still change and rerenders only those. */
  text: string;
  /** The text is complete, so nothing left open at its end renders as closed provisionally. */
  final?: boolean | undefined;
  components?: MarkdownComponents | undefined;
};

export const override = (
  components: MarkdownComponents,
  node: RenderedNode,
  children: ReactNode,
  fallback: () => ReactNode,
): ReactNode => {
  const Component = components[node.type] as
    | ComponentType<MarkdownComponentProps>
    | undefined;
  return Component ? <Component node={node}>{children}</Component> : fallback();
};

const noComponents: MarkdownComponents = {};

export const useMarkdown = ({
  text,
  final,
  components = noComponents,
}: MarkdownProps) => {
  const [session] = useState(createMarkdownSession);
  const [stableComponents, setStableComponents] = useState(components);
  if (
    stableComponents !== components &&
    !isSameComponents(stableComponents, components)
  ) {
    setStableComponents(components);
  }

  const root = session.update(text, { final: final === true });
  return { root, components: stableComponents };
};
