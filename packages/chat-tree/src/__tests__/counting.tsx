import type { ReactNode } from "react";
import type {
  TreeComponentProps,
  TreeComponents,
} from "react-unist-statepatch";
import { hastComponents } from "react-unist-statepatch/hast";
import { CodeTokens } from "../react/renderer.tsx";

const NODES = [
  "conversation",
  "message",
  "prose",
  "reasoning",
  "tool-call",
  "tool-result",
];

/** Components that draw what the defaults draw, with a `div` around each chat node, and count each time one runs. */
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
  };
  const defaults: TreeComponents = { ...hastComponents, code: CodeTokens };
  for (const [name, Default] of Object.entries(defaults))
    if (Default)
      components[name] = (props: TreeComponentProps) => {
        renders.count++;
        return <Default {...props} />;
      };
  for (const type of NODES)
    components[type] = ({ children }: TreeComponentProps) => {
      renders.count++;
      return <div data-node={type}>{children as ReactNode}</div>;
    };
  return { components, renders };
}
