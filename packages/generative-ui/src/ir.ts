/**
 * The generative-ui intermediate representation: a model-emitted, cross-platform
 * UI tree. React-free, so converters and non-web runtimes consume it without
 * pulling React. The flat `$type` shape is the canonical form; the legacy
 * `component` shape is accepted as a backward-compatible alias.
 *
 * Reserved keys are partitioned off from component props so the component prop
 * namespace stays fully free:
 *
 * - `$`-prefixed keys are framework-reserved (`$type`, `$key`, `$action`,
 *   `$status`). Components never declare `$`-prefixed props, so a component
 *   can use `type`, `status`, `variant`, etc. as ordinary props without
 *   colliding with the framework.
 * - `_type`, `_key`, and `_action` are reserved as the spelling models emit,
 *   since the `present` tool schema cannot name `$`-prefixed keys. Either
 *   spelling normalizes to the same element.
 * - `children` is additionally reserved (the JSX convention).
 * - every other key is an inline prop passed straight to the component.
 */

import { isReservedKey, MODEL_KEYS, readReserved, TYPE_KEY } from "./constants";
import { descend } from "./partialPath";
import { setOwnProperty } from "./setOwnProperty";

export const TEXT_SIZES = ["sm", "md", "lg", "xl", "2xl", "3xl"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const IMAGE_SIZE_TOKENS = ["sm", "md", "lg"] as const;
export type ImageSize = (typeof IMAGE_SIZE_TOKENS)[number] | number;

export const WEIGHTS = ["normal", "medium", "semibold", "bold"] as const;
export type Weight = (typeof WEIGHTS)[number];

export const COLORS = [
  "emphasis",
  "secondary",
  "alpha-70",
  "white",
  "white-70",
  "white-50",
] as const;
export type Color = (typeof COLORS)[number];

export const ALIGNS = ["start", "center", "end"] as const;
export type Align = (typeof ALIGNS)[number];

export const JUSTIFIES = ["start", "center", "end", "between"] as const;
export type Justify = (typeof JUSTIFIES)[number];

export const BUTTON_STYLES = [
  "primary",
  "secondary",
  "outline",
  "ghost",
  "danger",
] as const;
export type ButtonStyle = (typeof BUTTON_STYLES)[number];

export const ALERT_TONES = ["info", "success", "warning", "danger"] as const;
/** A severity level, from informational to destructive. */
export type AlertTone = (typeof ALERT_TONES)[number];

export const ICON_NAMES = [
  "sun",
  "moon",
  "cloud",
  "rain",
  "snow",
  "wind",
  "play",
  "pause",
  "check",
  "x",
  "star",
  "heart",
  "arrow-right",
  "arrow-up-right",
  "chevron-right",
  "calendar",
  "clock",
  "map-pin",
  "plane",
  "truck",
  "credit-card",
  "user",
  "search",
  "bell",
] as const;
/** A name from the built-in icon set; the closed enum lets the model see exactly which icons exist. */
export type IconName = (typeof ICON_NAMES)[number];

/**
 * Behavior payload carried by an interactive node. `type` is resolved by the host's action registry, not the renderer; keeping behavior as data keeps the tree serializable, so the same node renders on web while converters may bind the type to a native action id on other platforms. A `{ "$field": name }` value anywhere in the payload refers to the current value of the control with that `name`, resolved when the action fires, and `{ "$field": name, "fallback": value }` resolves to `fallback` when no control holds a value.
 */
export interface Action {
  readonly type: string;
  readonly [payload: string]: unknown;
}

/**
 * Anything renderable as generative UI, with reserved keys in the `$`
 * spelling. At the input boundary the renderer also accepts `number`,
 * `boolean`, `null`, `undefined`, and arrays (numbers render as text,
 * falsy/boolean as nothing, arrays as lists), and elements in the
 * `_type`/`_key`/`_action` spelling models emit, which this type does not
 * describe; {@link normalizeUINode} accepts that full range.
 */
export type UINode = string | number | UIElement | LegacyComponentNode;

export type UIChildren = UINode | readonly UINode[];

/** The flat node shape: inline props keep the tree compact and natural for a
 * model to emit, instead of a nested `{ type, props }` bag. Reserved keys are
 * stripped before props reach the component (see the module header). */
export interface UIElement {
  readonly $type: string;
  readonly $key?: string | number;
  readonly children?: UIChildren;
  readonly $action?: Action;
  readonly [prop: string]: unknown;
}

/**
 * The legacy node shape: a `component` name plus a nested `props` bag. Kept
 * for backward compatibility. New code authors the flat {@link UIElement}
 * shape instead.
 */
export interface LegacyComponentNode {
  readonly component: string;
  readonly props?: Record<string, unknown>;
  readonly children?: UIChildren;
  readonly key?: string;
}

export type UISpec = UINode | readonly UINode[];

/**
 * A node normalized to a single canonical shape: a `type` string, an inline
 * `props` bag, recursive `children`, an optional `key`, and an optional
 * `action`. Renderers and platform converters consume this form, so they never
 * branch on whether the model emitted the flat shape (in either reserved-key
 * spelling) or the legacy `component` shape, and they never see reserved keys
 * leak into component props.
 */
export interface NormalizedUIElement {
  readonly type: string;
  readonly props: Readonly<Record<string, unknown>>;
  readonly children?: NormalizedUINode | undefined;
  readonly key?: string | number | undefined;
  readonly action?: Action | undefined;
}

export type NormalizedUINode =
  | string
  | number
  | readonly NormalizedUINode[]
  | NormalizedUIElement
  | null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

type LegacyNodeRecord = { component: string } & Record<string, unknown>;

const isLegacyNode = (
  node: Record<string, unknown>,
): node is LegacyNodeRecord => typeof node["component"] === "string";

/** Bounds recursion so a runaway or adversarial model response cannot overflow
 * the stack; past this depth (far beyond any real UI) we stop. */
const MAX_DEPTH = 64;
const MAX_NODES = 5_000;

/**
 * Normalizes a generative-ui input to {@link NormalizedUINode}. The flat
 * `$type` shape (in either reserved-key spelling) and the legacy `component`
 * shape all map to the same canonical element, with reserved keys (`$type`,
 * `$key`, `$action`, their `_` spellings, and `children`) stripped from the
 * prop bag. A node that carries neither a type nor a `component` string is not
 * renderable and resolves to `null` rather than throwing, so a
 * partially-streamed or malformed node degrades to "render nothing". The one
 * exception is a complete root object with `children` and no type, which
 * normalizes to those children.
 *
 * `partialPath` carries streaming state from the tool-args parse meta: a node
 * whose type is still mid-arrival is held back (resolves to `null`) until it
 * completes, and the path is threaded into `children` so a nested streaming
 * node is held back while completed siblings render. Omit it for a
 * non-streaming (converter) normalize.
 */
export function normalizeUINode(
  node: unknown,
  partialPath?: readonly string[] | undefined,
  depth = 0,
): NormalizedUINode {
  return normalizeNode(node, partialPath, depth, { remaining: MAX_NODES });
}

function normalizeNode(
  node: unknown,
  partialPath: readonly string[] | undefined,
  depth: number,
  budget: { remaining: number },
): NormalizedUINode {
  if (depth > MAX_DEPTH) return null;
  if (node == null || typeof node === "boolean") return null;
  if (typeof node === "string" || typeof node === "number") {
    if (budget.remaining === 0) return null;
    budget.remaining--;
    return node;
  }
  if (Array.isArray(node)) {
    const children: NormalizedUINode[] = [];
    const width = Math.min(node.length, MAX_NODES);
    for (let index = 0; index < width && budget.remaining > 0; index++) {
      children.push(
        normalizeNode(
          node[index],
          descend(partialPath, String(index)),
          depth + 1,
          budget,
        ),
      );
    }
    return children;
  }
  if (!isRecord(node)) return null;

  // The flat shape is the canonical form; detect it first so a flat node that
  // happens to use `component` as an ordinary prop is not swallowed by the
  // legacy `component`-shape branch.
  const typeKey = node[TYPE_KEY] != null ? TYPE_KEY : MODEL_KEYS.type;
  const type = node[typeKey];
  if (typeof type === "string") {
    if (partialPath?.length === 1 && partialPath[0] === typeKey) return null;
    if (budget.remaining === 0) return null;
    budget.remaining--;
    // A key still streaming in is a prefix of the final one, so the node stays keyless until it completes.
    const keyName = node["$key"] != null ? "$key" : MODEL_KEYS.key;
    const keyStreaming =
      partialPath?.length === 1 && partialPath[0] === keyName;
    const children = node["children"];
    // Reserved keys never reach the prop bag the component sees (see the
    // module header), including strays such as `$status`, so they cannot leak
    // to converters or components.
    return {
      type,
      props: copyProps(node, Object.keys(node), "children"),
      children: normalizeChildren(children, partialPath, depth, budget),
      key: keyStreaming
        ? undefined
        : (readReserved(node, "key") as string | number | undefined),
      action: readReserved(node, "action") as Action | undefined,
    };
  }

  if (isLegacyNode(node)) {
    if (budget.remaining === 0) return null;
    budget.remaining--;
    // The nested `props` bag reserves `children` too. A node without its own
    // `children` takes them from there, walked under the same limits, so the
    // component only ever receives children that were normalized.
    const { children: propChildren, ...props } = (node.props ?? {}) as Record<
      string,
      unknown
    >;
    return {
      type: node.component,
      props: stripReservedProps(props),
      children:
        node.children !== undefined
          ? normalizeChildren(node.children, partialPath, depth, budget)
          : normalizeChildren(
              propChildren,
              descend(partialPath, "props"),
              depth,
              budget,
            ),
      key: node.key as string | undefined,
    };
  }

  // Models sometimes wrap the whole tree in a typeless `{ children }` root.
  // Unwrapping waits for the complete root, since a model that streams `_type`
  // after `children` would otherwise flash the children unwrapped.
  if (depth === 0 && partialPath === undefined && "children" in node) {
    return (
      normalizeChildren(node["children"], undefined, depth, budget) ?? null
    );
  }

  return null;
}

function stripReservedProps(
  props: Record<string, unknown>,
): Record<string, unknown> {
  const keys = Object.keys(props);
  return keys.some(isReservedKey) ? copyProps(props, keys) : props;
}

// Builds a fresh object instead of deleting from a spread copy, which would leave every later prop read on a slow dictionary-mode object.
function copyProps(
  source: Record<string | symbol, unknown>,
  keys: readonly string[],
  omit?: string,
): Record<string, unknown> {
  const props: Record<string | symbol, unknown> = {};
  for (const key of keys) {
    if (key !== omit && !isReservedKey(key)) {
      setOwnProperty(props, key, source[key]);
    }
  }
  for (const symbol of Object.getOwnPropertySymbols(source)) {
    if (Object.prototype.propertyIsEnumerable.call(source, symbol)) {
      props[symbol] = source[symbol];
    }
  }
  return props;
}

function normalizeChildren(
  children: unknown,
  partialPath: readonly string[] | undefined,
  depth: number,
  budget: { remaining: number },
): NormalizedUINode | undefined {
  if (children === undefined) return undefined;
  return normalizeNode(
    children,
    descend(partialPath, "children"),
    depth + 1,
    budget,
  );
}

/**
 * Normalizes the root of a {@link UISpec}, preserving whether the root was a
 * single node or a list.
 */
export function normalizeSpec(spec: UISpec): {
  readonly root: NormalizedUINode | readonly NormalizedUINode[];
} {
  return { root: normalizeUINode(spec) };
}
