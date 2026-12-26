import { createElement, type ReactNode } from "react";
import type {
  TreeComponentProps,
  TreeComponents,
} from "react-unist-statepatch";
import { CodeTokens } from "../react/renderer.tsx";

const TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "br",
  "blockquote",
  "ol",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "pre",
  "em",
  "strong",
  "del",
  "a",
  "img",
  "input",
];
const NODES = [
  "conversation",
  "message",
  "prose",
  "reasoning",
  "tool-call",
  "tool-result",
];

/** Components that draw what the defaults draw, and count each time one runs. */
export function countingComponents(): {
  components: TreeComponents;
  renders: { count: number };
} {
  const renders = { count: 0 };
  const components: TreeComponents = {
    text: ({ node }) => {
      renders.count++;
      return (node as unknown as { value: string }).value;
    },
    code: ({ node, ...props }) => {
      renders.count++;
      return <CodeTokens node={node as never} {...props} />;
    },
  };
  for (const tag of TAGS)
    components[tag] = ({ node: _, children, ...props }: TreeComponentProps) => {
      renders.count++;
      return createElement(tag, props, children as ReactNode);
    };
  for (const type of NODES)
    components[type] = ({ children }: TreeComponentProps) => {
      renders.count++;
      return <div data-node={type}>{children as ReactNode}</div>;
    };
  return { components, renders };
}
