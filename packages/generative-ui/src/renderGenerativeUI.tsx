import { RadioGroupScope } from "./RadioGroupScope";
import { getPartialJsonObjectMeta } from "assistant-stream/utils";
import * as React from "react";
import { Fragment, type ReactNode } from "react";
import { z } from "zod";
import { hasFieldReference, resolveFieldReferences } from "./fieldReferences";
import {
  normalizeUINode,
  type Action,
  type NormalizedUIElement,
  type NormalizedUINode,
} from "./ir";
import { descend } from "./partialPath";
import { setOwnProperty } from "./setOwnProperty";
import type { GenerativeUILibrary, GenerativeUIRenderContext } from "./types";

const DEFAULT_CONTEXT: GenerativeUIRenderContext = { status: "done" };

const isElement = (node: NormalizedUINode): node is NormalizedUIElement =>
  typeof node === "object" && node !== null && !Array.isArray(node);

/**
 * Renders a generative-ui tree against a {@link GenerativeUILibrary}.
 *
 * The model emits each node as a flat object `{ _type, ...props }`. We first
 * normalize that wire form into the canonical {@link NormalizedUINode} (with
 * `children` lifted to a reserved top-level key), then render: each `type` is
 * looked up in the library and its `props` are passed to the component's
 * `render(props)`, with `children` rendered recursively so components can nest.
 * A prop that several components declare loses a value the component's own
 * schema rejects when another declaring component's schema accepts it, since
 * the merged `present` schema lets the model send either.
 */
export function renderGenerativeUI(
  node: unknown,
  library: GenerativeUILibrary,
  context: GenerativeUIRenderContext = DEFAULT_CONTEXT,
): ReactNode {
  return renderGenerativeUITree(node, library, context, undefined);
}

type ChildKey = {
  kind: string;
  model: string | undefined;
  key: string;
  /** Whether the child was still streaming in, the only time its `$key` can still arrive. */
  streaming: boolean;
};

/** The React keys a renderer that stays mounted carries from one render to the next. */
export type ChildKeyMemory = {
  /** Each list's child keys from the last committed render, by list path. */
  readonly committed: ReadonlyMap<string, readonly ChildKey[]>;
  /** The React key each model-keyed child holds, by list path and `$key` as a JSON pair. */
  readonly keyed: Map<string, string>;
  /** The short id that stands as the path of the lists under each child, by the child's list path and React key as a JSON pair. */
  readonly paths: Map<string, string>;
  /** Each list's child keys from this render, committed once it commits. */
  readonly rendered: Map<string, ChildKey[]>;
};

/** {@link renderGenerativeUI} with key memory, so a child keeps its React key when its `$key` streams in after it mounted. */
export function renderGenerativeUITree(
  node: unknown,
  library: GenerativeUILibrary,
  context: GenerativeUIRenderContext,
  keys: ChildKeyMemory | undefined,
): ReactNode {
  // Tool args are parsed incrementally, and the parse meta records which path
  // is still mid-arrival, so normalization can hold back a node whose type
  // string has not finished streaming.
  const meta = getPartialJsonObjectMeta(node as Record<symbol, unknown>);
  const partialPath = meta?.state === "partial" ? meta.partialPath : undefined;
  const rendered = renderNode(
    normalizeUINode(node, partialPath),
    library,
    withFieldFallbacks(context),
    keys,
    "",
    partialPath,
  );
  return rendered !== null && typeof rendered === "object" ? (
    <RadioGroupScope>{rendered}</RadioGroupScope>
  ) : (
    rendered
  );
}

// A component that dispatches `$action` itself reads no control, so each `$field` reference left in it becomes its fallback.
const withFieldFallbacks = (
  context: GenerativeUIRenderContext,
): GenerativeUIRenderContext => {
  const { dispatch } = context;
  if (dispatch === undefined) return context;
  return {
    ...context,
    dispatch: (action) =>
      dispatch(
        hasFieldReference(action)
          ? (resolveFieldReferences(action, {}) as Action)
          : action,
      ),
  };
};

function renderNode(
  node: NormalizedUINode,
  library: GenerativeUILibrary,
  context: GenerativeUIRenderContext,
  keys: ChildKeyMemory | undefined,
  path: string,
  partialPath: readonly string[] | undefined,
): ReactNode {
  if (node == null || typeof node === "boolean") return null;
  if (typeof node === "string" || typeof node === "number") return node;
  if (Array.isArray(node)) {
    const childKeys = keys
      ? rememberedKeys(node, keys, path, partialPath)
      : node.map(nodeKey);
    return node.map((child, index) => (
      <Fragment key={childKeys[index]}>
        {renderNode(
          child,
          library,
          context,
          keys,
          keys ? childPath(keys, path, childKeys[index]!) : path,
          descend(partialPath, String(index)),
        )}
      </Fragment>
    ));
  }
  return isElement(node)
    ? renderElement(node, library, context, keys, path, partialPath)
    : null;
}

// A list's path is a small number looked up by its parent's path and the React key of the child it hangs under, so its length never depends on a `$key`: a long one sits in the entries of the child that carries it and in none of those below.
function childPath(keys: ChildKeyMemory, path: string, key: string): string {
  const id = JSON.stringify([path, key]);
  let child = keys.paths.get(id);
  if (child === undefined) {
    child = String(keys.paths.size + 1);
    keys.paths.set(id, child);
  }
  return child;
}

// A keyed child keeps the key it first rendered with: the positional key of the keyless child it was while it streamed in, when its `$key` came after its `$type`. Keyed children claim their keys first, so a keyless sibling at that position takes another.
function rememberedKeys(
  nodes: readonly NormalizedUINode[],
  keys: ChildKeyMemory,
  path: string,
  partialPath: readonly string[] | undefined,
): string[] {
  const previous = keys.committed.get(path) ?? [];
  const children = nodes.map((node, index) => ({
    kind: nodeKind(node),
    model: modelKey(node),
    streaming: partialPath?.[0] === String(index),
  }));
  const taken = new Set<string>();
  // Each key counts its own repeats and resumes from the last number it handed out, so a list whose siblings all share one key is still keyed in linear time.
  const repeats = new Map<string, number>();
  const claim = (key: string) => {
    let unique = key;
    let repeat = repeats.get(key) ?? 0;
    while (taken.has(unique)) unique = `${key}'${++repeat}`;
    if (repeat > 0) repeats.set(key, repeat);
    taken.add(unique);
    return unique;
  };
  const assigned = children.map(({ kind, model }, index) => {
    if (model === undefined) return undefined;
    const id = JSON.stringify([path, model]);
    const remembered = keys.keyed.get(id);
    const before = previous[index];
    const key = claim(
      remembered ??
        (before?.streaming && before.model === undefined && before.kind === kind
          ? before.key
          : `model:${model}`),
    );
    if (remembered === undefined) keys.keyed.set(id, key);
    return key;
  });
  const result = children.map(
    ({ kind }, index) => assigned[index] ?? claim(`${index}:${kind}`),
  );
  keys.rendered.set(
    path,
    children.map((child, index) => ({ ...child, key: result[index]! })),
  );
  return result;
}

function renderElement(
  element: NormalizedUIElement,
  library: GenerativeUILibrary,
  context: GenerativeUIRenderContext,
  keys: ChildKeyMemory | undefined,
  path: string,
  partialPath: readonly string[] | undefined,
): ReactNode {
  const entry = Object.hasOwn(library, element.type)
    ? library[element.type]
    : undefined;
  if (!entry) {
    reportUnknownComponent(element.type, Object.keys(library));
    return null;
  }

  // Components that opt out of prop streaming wait until their props are
  // complete rather than rendering from a partial parse.
  if (!entry.streamProperties && context.status === "streaming") return null;

  // `children` is a reserved top-level key on the normalized element, not a
  // prop, so it is not in `props`. Inject the framework props last so the model
  // can never override them. `$action` is likewise reserved and stripped from
  // the prop bag during normalization, so it is re-injected here for components
  // that carry behavior (e.g. `Button`).
  const props = withoutForeignValues(element.type, element.props, library);
  props["$status"] = context.status;
  if (context.dispatch !== undefined) {
    props["$dispatch"] = context.dispatch;
  }
  if (context.imageOrigins !== undefined) {
    props["$imageOrigins"] = context.imageOrigins;
  }
  if (element.action !== undefined) {
    props["$action"] = element.action;
  }
  if (element.children !== undefined) {
    props["children"] = renderNode(
      element.children,
      library,
      context,
      keys,
      path,
      descend(partialPath, "children"),
    );
  }

  return (
    <ElementBoundary key={element.type}>
      <GenerativeUIComponentRenderer render={entry.render} props={props} />
    </ElementBoundary>
  );
}

type ElementBoundaryProps = { children: ReactNode };
type ElementBoundaryState = { children: ReactNode; failed: boolean };

const ElementBoundary =
  typeof React.Component === "function"
    ? class extends React.Component<
        ElementBoundaryProps,
        ElementBoundaryState
      > {
        override state: ElementBoundaryState = {
          children: this.props.children,
          failed: false,
        };

        static getDerivedStateFromError() {
          return { failed: true };
        }

        static getDerivedStateFromProps(
          props: ElementBoundaryProps,
          state: ElementBoundaryState,
        ): Partial<ElementBoundaryState> | null {
          return props.children === state.children
            ? null
            : { children: props.children, failed: false };
        }

        override render() {
          return this.state.failed ? null : this.props.children;
        }
      }
    : ({ children }: ElementBoundaryProps) => children;

const propOwnersByLibrary = new WeakMap<
  GenerativeUILibrary,
  Map<string, Map<string, z.ZodType>>
>();

const getPropOwners = (library: GenerativeUILibrary) => {
  let propOwners = propOwnersByLibrary.get(library);
  if (!propOwners) {
    propOwners = new Map();
    for (const [type, entry] of Object.entries(library)) {
      if (!(entry.properties instanceof z.ZodObject)) continue;
      for (const [key, schema] of Object.entries(entry.properties.shape)) {
        const owners = propOwners.get(key) ?? new Map<string, z.ZodType>();
        owners.set(type, schema);
        propOwners.set(key, owners);
      }
    }
    propOwnersByLibrary.set(library, propOwners);
  }
  return propOwners;
};

function withoutForeignValues(
  type: string,
  props: Record<string, unknown>,
  library: GenerativeUILibrary,
): Record<string, unknown> {
  const propOwners = getPropOwners(library);
  const kept: Record<string, unknown> = {};
  for (const key of Object.keys(props)) {
    const value = props[key];
    if (!isForeignValue(propOwners.get(key), type, value)) {
      setOwnProperty(kept, key, value);
    }
  }
  return kept;
}

function isForeignValue(
  owners: Map<string, z.ZodType> | undefined,
  type: string,
  value: unknown,
): boolean {
  if (owners === undefined || owners.size < 2) return false;
  const own = owners.get(type);
  if (own === undefined || own.safeParse(value).success) return false;
  for (const [owner, schema] of owners) {
    if (owner !== type && schema.safeParse(value).success) return true;
  }
  return false;
}

/**
 * Mounts a single node's `render` on its own fiber so the function may use
 * hooks and hold state independently of its siblings and parent.
 */
function GenerativeUIComponentRenderer({
  render,
  props,
}: {
  render: (props: any) => ReactNode;
  props: Record<string, unknown>;
}): ReactNode {
  return render(props);
}

/** A coarse kind tag for a child, used in its list key so a node changing kind
 * at a given index forces a remount rather than a wrong-fiber reuse. */
function nodeKind(node: NormalizedUINode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return "#text";
  if (Array.isArray(node)) return "#array";
  return isElement(node) ? node.type : "";
}

function modelKey(node: NormalizedUINode): string | undefined {
  return isElement(node) &&
    (typeof node.key === "string" || typeof node.key === "number")
    ? String(node.key)
    : undefined;
}

// A model key keeps a child's identity when the model reorders a list. Without one, the index pairs with the node's kind, so a kind change at an index remounts instead of handing a streaming node's hook state to a different component.
function nodeKey(node: NormalizedUINode, index: number): string {
  const model = modelKey(node);
  return model !== undefined ? `model:${model}` : `${index}:${nodeKind(node)}`;
}

function reportUnknownComponent(type: string, available: string[]): void {
  if (process.env["NODE_ENV"] !== "production") {
    // eslint-disable-next-line no-console
    console.error(
      `[@assistant-ui/generative-ui] Unknown component "${type}". ` +
        `Available components: ${available.join(", ") || "(none)"}.`,
    );
  }
}
