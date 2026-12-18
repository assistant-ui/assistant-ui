"use client";

import {
  type ComponentType,
  type FC,
  type ReactNode,
  createElement,
  useMemo,
} from "react";
import { useAuiState } from "@assistant-ui/store";
import type {
  GenerativeUINode,
  GenerativeUISpec,
} from "../../../types/message";
import type {
  GenerativeUIComponentRegistry,
  GenerativeUIRenderProps,
} from "../../types/MessagePartComponentTypes";

/**
 * Thrown when a generative-ui spec references a component name that is not
 * present in the consumer-provided allowlist. The allowlist is the security
 * boundary in the same-realm rendering path — there is no fallback by
 * default. Pass `Fallback` to opt into a soft-fail UX.
 */
export class GenerativeUIRenderError extends Error {
  public readonly componentName: string;

  constructor(
    componentName: string,
    message = `Component "${componentName}" is not in the generative-ui allowlist.`,
  ) {
    super(message);
    this.name = "GenerativeUIRenderError";
    this.componentName = componentName;
  }
}

const isObjectNode = (
  node: GenerativeUINode,
): node is Extract<GenerativeUINode, { component: string }> =>
  typeof node === "object" && node !== null && !Array.isArray(node);

const toNodeList = (
  value: GenerativeUINode | null | undefined,
): readonly GenerativeUINode[] => {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
};

const warn = (message: string, ...args: unknown[]) => {
  if (process.env.NODE_ENV !== "production") {
    console.warn(message, ...args);
  }
};

/** Bounds recursion so a runaway or adversarial model response cannot overflow the stack. */
const MAX_DEPTH = 64;

const renderNode = (
  node: GenerativeUINode | undefined,
  components: GenerativeUIComponentRegistry,
  Fallback: GenerativeUIRenderProps["Fallback"],
  path: string,
  depth = 0,
): ReactNode => {
  if (depth > MAX_DEPTH) {
    warn(
      `[generative-ui] Skipping node nested past ${MAX_DEPTH} levels at ${path}.`,
    );
    return null;
  }
  if (node === undefined || node === null) return null;

  if (typeof node === "string" || typeof node === "number") return node;

  if (Array.isArray(node)) {
    return node.map((child, i) =>
      renderNode(child, components, Fallback, `${path}/${i}`, depth + 1),
    );
  }

  if (
    !isObjectNode(node) ||
    !("component" in node) ||
    typeof node.component !== "string"
  ) {
    warn(`[generative-ui] Skipping malformed node at ${path}:`, node);
    return null;
  }

  const { component, props, children } = node;
  // `key` is parsed JSON and can hold any value. React coerces a key to a
  // string when it creates the element, and that throws for some objects.
  const key =
    typeof node.key === "string" || typeof node.key === "number"
      ? node.key
      : path;

  const Resolved = Object.hasOwn(components, component)
    ? components[component]
    : undefined;
  if (!Resolved) {
    if (Fallback) {
      return <Fallback key={key} component={component} props={props} />;
    }
    throw new GenerativeUIRenderError(component);
  }

  const rendered = toNodeList(children).map((child, i) =>
    renderNode(child, components, Fallback, `${path}/${i}`, depth + 1),
  );
  // The child count comes from the spec, so the children are handed over as a
  // prop: spread into the call, a long enough list would exhaust the stack.
  return createElement(Resolved, {
    ...(props ?? {}),
    key,
    ...(rendered.length > 0 && {
      children: rendered.length === 1 ? rendered[0] : rendered,
    }),
  });
};

/**
 * Internal renderer. Resolves a {@link GenerativeUISpec} against the consumer
 * allowlist. Used by `MessagePrimitive.GenerativeUI` and by
 * `MessagePrimitive.Parts` when handling a `generative-ui` part.
 */
export const GenerativeUIRender: FC<GenerativeUIRenderProps> = ({
  spec,
  components,
  Fallback,
}) => {
  const nodes = useMemo(() => toNodeList(spec?.root), [spec]);

  return (
    <>
      {nodes.map((node, i) => renderNode(node, components, Fallback, `${i}`))}
    </>
  );
};

GenerativeUIRender.displayName = "GenerativeUIRender";

export namespace MessagePrimitiveGenerativeUI {
  export type Props = {
    /**
     * The component allowlist. Keys are the names referenced in the spec
     * (e.g. `"Card"`, `"Button"`), values are the React components.
     *
     * This is the security boundary — any name not in the allowlist is
     * rejected with {@link GenerativeUIRenderError}.
     */
    components: GenerativeUIComponentRegistry;
    /**
     * Optional override spec. If omitted, the primitive reads the
     * `generative-ui` part from the surrounding `MessagePartProvider` /
     * `PartByIndexProvider` context.
     */
    spec?: GenerativeUISpec | undefined;
    /** Optional fallback for unknown component names. */
    Fallback?:
      | ComponentType<{ component: string; props?: unknown }>
      | undefined;
  };
}

/**
 * Renders a generative-ui message part using a consumer-provided allowlist.
 *
 * The agent emits a `generative-ui` message part containing a JSON spec
 * (see {@link GenerativeUISpec}). This primitive walks the spec and resolves
 * each `component` name against the allowlist. Names not in the allowlist
 * throw {@link GenerativeUIRenderError} unless a `Fallback` is provided.
 *
 * Stream-friendly: a partial spec renders progressively as it is filled in.
 *
 * @example
 * ```tsx
 * <MessagePrimitive.GenerativeUI
 *   components={{ Card: MyCard, Button: MyButton }}
 * />
 * ```
 */
export const MessagePrimitiveGenerativeUI: FC<
  MessagePrimitiveGenerativeUI.Props
> = ({ components, spec, Fallback }) => {
  // Selector reads store state only — combining with the `spec` prop inside
  // the selector closes over a value that may change identity per render and
  // would trigger spurious tearing-detection re-renders in
  // `useSyncExternalStore`.
  const storeSpec = useAuiState((s) => {
    const part = s.part as { type?: string; spec?: GenerativeUISpec };
    return part?.type === "generative-ui" ? part.spec : undefined;
  });
  const partSpec = spec ?? storeSpec;

  if (!partSpec) return null;

  return (
    <GenerativeUIRender
      spec={partSpec}
      components={components}
      Fallback={Fallback}
    />
  );
};

MessagePrimitiveGenerativeUI.displayName = "MessagePrimitive.GenerativeUI";
