import {
  resolveSpec,
  type ActionBinding,
  type ResolvedElement,
  type Spec,
} from "generative-frame/spec";
import { withoutFieldReferences } from "../fieldReferences";
import type { Action, UIElement, UISpec } from "../ir";
import { BOUND_VALUE_PROPS, vocabularyEvents } from "./wiring";

/** Options for {@link specToUISpec}. */
export type SpecToUISpecOptions = {
  /** The state to show the spec in, such as a store's `getState()` after the user's changes. Defaults to `spec.state`. */
  state?: unknown;
};

/**
 * One state path and the controls bound to it and beneath it. `below` is only
 * built once a read descends past the path: splitting every bound path up
 * front would allocate a node for each of its tokens even when no action ever
 * reads there.
 */
type FieldTree = {
  /** The control bound to exactly this path, if there is one. */
  name?: string;
  /** Each control bound deeper than this path, as its full path and name, in spec order. */
  under: (readonly [path: string, name: string])[];
  /** How long this path is, which is where the next token of every path in `under` begins. */
  length: number;
  /** The entries of `under` grouped by that next token. */
  below?: Map<string, FieldTree>;
  /** The result of reading this path, and the entries it copied, for each value the read resolved to. */
  overlays?: Map<unknown, { result: unknown; cost: number }>;
};

type Conversion = {
  spec: Spec;
  fields: Map<string, string>;
  tree: FieldTree;
  /** How many entries the nodes may still copy from resolved values; below zero once the conversion copied too many. */
  budget: number;
};

// A read resolves to the state value itself, whatever its size, and each occurrence of an element that reads it copies the value's entries into its own node.
const MAX_COPIED_ENTRIES = 500_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const normalize = (path: string) =>
  path === "" || path.startsWith("/") ? path : `/${path}`;

const escapeToken = (key: string) =>
  key.replaceAll("~", "~0").replaceAll("/", "~1");

const unescapeToken = (token: string) =>
  token.replaceAll("~1", "/").replaceAll("~0", "~");

// A state path or a control's name keys a map lookup once per `repeat` item, and V8 hashes a string of more than 16,383 characters by its length alone, so thousands of such keys of equal length are each compared in full against the others, on a lookup that misses as much as on one that hits.
const MAX_FIELD_KEY_LENGTH = 1000;

const boundPath = (element: ResolvedElement) => {
  const path = BOUND_VALUE_PROPS.map(([prop]) => element.bindings[prop]).find(
    (bound) => bound !== undefined,
  );
  return path !== undefined && path.length <= MAX_FIELD_KEY_LENGTH
    ? path
    : undefined;
};

// A control repeated per item binds its own path, so that path names it when it has no `name`.
const fieldName = (spec: Spec, element: ResolvedElement, path: string) => {
  const name = element.props["name"];
  if (typeof name === "string" && name.length <= MAX_FIELD_KEY_LENGTH)
    return name;
  const raw = BOUND_VALUE_PROPS.map(
    ([prop]) => spec.elements[element.id]?.props?.[prop],
  ).find(isRecord);
  return typeof raw?.["$bindState"] === "string" ? element.id : path;
};

function collectFields(
  spec: Spec,
  element: ResolvedElement,
  fields: Map<string, string>,
) {
  const path = boundPath(element);
  if (path !== undefined && !fields.has(path)) {
    fields.set(path, fieldName(spec, element, path));
  }
  for (const child of element.children) collectFields(spec, child, fields);
}

// A name that several bound paths share, such as a static `name` on a control repeated per item, cannot tell them apart, so each of those controls is named by its path instead, numbered if that still collides.
function boundFields(spec: Spec, root: ResolvedElement) {
  const fields = new Map<string, string>();
  collectFields(spec, root, fields);
  const uses = new Map<string, number>();
  for (const name of fields.values()) uses.set(name, (uses.get(name) ?? 0) + 1);
  for (const [path, name] of fields) {
    if (uses.get(name)! > 1) fields.set(path, path);
  }
  const taken = new Set<string>();
  for (const [path, name] of fields) {
    let unique = name;
    for (let n = 2; taken.has(unique); n++) unique = `${name}#${n}`;
    taken.add(unique);
    fields.set(path, unique);
  }
  return fields;
}

function fieldTree(fields: Map<string, string>): FieldTree {
  const name = fields.get("");
  return {
    ...(name !== undefined ? { name } : {}),
    under: [...fields].filter(([path]) => path.startsWith("/")),
    length: 0,
  };
}

function fieldsBelow(tree: FieldTree): Map<string, FieldTree> {
  if (tree.below) return tree.below;
  const below = new Map<string, FieldTree>();
  for (const field of tree.under) {
    const [path, name] = field;
    const slash = path.indexOf("/", tree.length + 1);
    const end = slash === -1 ? path.length : slash;
    const token = path.slice(tree.length + 1, end);
    let next = below.get(token);
    if (!next) {
      next = { under: [], length: end };
      below.set(token, next);
    }
    if (slash === -1) next.name = name;
    else next.under.push(field);
  }
  tree.below = below;
  return below;
}

function fieldsAt(tree: FieldTree, path: string): FieldTree | undefined {
  let at: FieldTree | undefined = tree;
  for (const token of path.split("/").slice(1)) {
    at = fieldsBelow(at).get(token);
    if (!at) return undefined;
  }
  return at;
}

/** The state path a read in an action param stands for, in the order the renderer resolves its keys. */
function readPath(
  raw: Record<string, unknown>,
  itemPath: string | undefined,
): string | undefined {
  for (const key of ["$state", "$bindState"]) {
    if (key in raw) {
      const path = raw[key];
      return typeof path === "string" ? normalize(path) : undefined;
    }
  }
  for (const key of ["$item", "$bindItem"]) {
    if (key in raw) {
      const field = raw[key];
      if (itemPath === undefined || typeof field !== "string") return undefined;
      return field ? `${itemPath}${normalize(field)}` : itemPath;
    }
  }
  return undefined;
}

/**
 * The resolved `value` of a read of the path `tree` stands for, with each
 * bound control at or under that path read through `$field` when the action
 * runs and its value now as the fallback. A control can bind a path the state
 * does not hold yet, such as a field of an empty or `null` form, so its key
 * is added.
 */
function overlay(
  value: unknown,
  tree: FieldTree | undefined,
  conversion: Conversion,
): unknown {
  if (!tree) return value;
  if (conversion.budget < 0) return undefined;
  const { name } = tree;
  if (name !== undefined) {
    return value === undefined
      ? { $field: name }
      : { $field: name, fallback: value };
  }
  if (tree.under.length === 0) return value;
  const below = fieldsBelow(tree);
  if (Array.isArray(value)) {
    conversion.budget -= value.length;
    return value.map((item, index) =>
      overlay(item, below.get(String(index)), conversion),
    );
  }
  if (value !== undefined && value !== null && !isRecord(value)) return value;
  const keys = new Set(isRecord(value) ? Object.keys(value) : []);
  for (const token of below.keys()) keys.add(unescapeToken(token));
  conversion.budget -= keys.size;
  return Object.fromEntries(
    [...keys].map((key) => [
      key,
      overlay(
        isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined,
        below.get(escapeToken(key)),
        conversion,
      ),
    ]),
  );
}

/** What `overlay` gives for a read of the path `tree` stands for, computed a single time and shared by every action that reads the same value at that path. */
function overlayOnce(
  value: unknown,
  tree: FieldTree | undefined,
  conversion: Conversion,
): unknown {
  if (!tree) return value;
  const overlays = (tree.overlays ??= new Map());
  let known = overlays.get(value);
  if (known) {
    // A shared result is still written out once per read, so each read pays for its entries.
    conversion.budget -= known.cost;
  } else {
    const before = conversion.budget;
    const result = overlay(value, tree, conversion);
    known = { result, cost: before - conversion.budget };
    overlays.set(value, known);
  }
  return known.result;
}

/** Walks an action's params as the spec wrote them beside their resolved values, overlaying each read of state. */
function live(
  raw: unknown,
  value: unknown,
  itemPath: string | undefined,
  conversion: Conversion,
): unknown {
  if (Array.isArray(raw)) {
    return Array.isArray(value)
      ? raw.map((item, index) => live(item, value[index], itemPath, conversion))
      : value;
  }
  if (!isRecord(raw)) return value;
  if (["$cond", "$calc", "$template"].some((key) => key in raw)) return value;
  const path = readPath(raw, itemPath);
  if (path !== undefined)
    return overlayOnce(value, fieldsAt(conversion.tree, path), conversion);
  if (Object.keys(raw).some((key) => key.startsWith("$")) || !isRecord(value))
    return value;
  return Object.fromEntries(
    Object.keys(raw).map((key) => [
      key,
      live(raw[key], value[key], itemPath, conversion),
    ]),
  );
}

const rawBindings = (spec: Spec, id: string, event: string) => {
  const bound = spec.elements[id]?.on?.[event];
  return (Array.isArray(bound) ? bound : [bound]).filter(
    (binding: unknown): binding is ActionBinding =>
      typeof (binding as ActionBinding | null | undefined)?.action === "string",
  );
};

function toNode(element: ResolvedElement, conversion: Conversion): UIElement {
  const { spec, fields } = conversion;
  const events = vocabularyEvents(element.type);
  const actionFor = (event: string): Action | undefined => {
    const resolved = element.on[event] ?? [];
    const index = resolved.findIndex((entry) => entry.action !== "setState");
    if (index === -1 || conversion.budget < 0) return undefined;
    const raw = rawBindings(spec, element.id, event)[index]?.params ?? {};
    // A control may be read only through the `$field` references `live` adds, so any that the state or literal params bring into the resolved params are stripped first.
    const params = live(
      raw,
      withoutFieldReferences(resolved[index]!.params),
      element.itemPath,
      conversion,
    );
    // Params written as a single expression may resolve to a string, an array or any other value, and only an object holds params an action can carry.
    const entries = isRecord(params) ? Object.entries(params) : [];
    conversion.budget -= entries.length;
    if (conversion.budget < 0) return undefined;
    return {
      ...Object.fromEntries(entries.filter(([, value]) => value !== undefined)),
      type: resolved[index]!.action,
    };
  };
  const props: Record<string, unknown> = { ...element.props };
  for (const event of events) {
    const footer = props[event];
    if (!isRecord(footer)) continue;
    const action = actionFor(event);
    if (!action) continue;
    conversion.budget -= Object.keys(footer).length;
    props[event] = { ...footer, $action: action };
  }
  const path = boundPath(element);
  const name = path === undefined ? undefined : fields.get(path);
  if (name !== undefined) props["name"] = name;
  const action = events[0] === undefined ? undefined : actionFor(events[0]);
  return {
    ...props,
    $type: element.type,
    ...(element.key !== undefined
      ? { $key: `${element.key}:${element.id}` }
      : {}),
    ...(element.children.length > 0
      ? {
          children: element.children.map((child) => toNode(child, conversion)),
        }
      : {}),
    ...(action ? { $action: action } : {}),
  };
}

/**
 * Converts a generative-frame spec into the tree that `toSlackBlocks`,
 * `toAdaptiveCard`, and `generativeUIToJSX` read, showing the spec as the
 * renderer would for one state (see `resolveSpec`). The first event a
 * component emits, and the event a Card footer button emits, become its
 * `$action`: the first action bound to the event other than `setState`, with
 * its resolved params. A control whose value is bound gets a `name` unless it
 * has one: its element id for `$bindState`, or its state path for
 * `$bindItem`, which differs per item; controls that would share a name are
 * named by their state paths. A control bound to a state path of over 1,000
 * characters is converted as if it were not bound, and a bound control's
 * `name` that long is replaced as if it had none. A param that reads a bound control's
 * state, through `$state` or through `$item` inside a `repeat`, becomes a
 * `{ $field }` reference to that control with its value now as the
 * `fallback`, so the action reads what the user entered, and a param that
 * reads a path above bound controls, such as a whole form object or a list
 * item, carries such a reference in each control's place. No other object
 * reads a control: one in the state or written in the params that is shaped
 * like a `$field` reference is passed on without its `$field` key. A param
 * that reads `$event` is left out, since the platform passes what the event
 * carries as `$input`. `watch` and named slots have no equivalent and are
 * left out, as are params that do not resolve to an object. A node copies the
 * entries of a state value that it reads as its params, as a Card footer, or
 * above a bound control; when the nodes of a spec copy more than 500,000
 * entries between them, the spec converts to an empty tree.
 */
export function specToUISpec(
  spec: Spec,
  options: SpecToUISpecOptions = {},
): UISpec {
  const resolved = resolveSpec(spec, options);
  if (!resolved) return [];
  const fields = boundFields(spec, resolved);
  const conversion: Conversion = {
    spec,
    fields,
    tree: fieldTree(fields),
    budget: MAX_COPIED_ENTRIES,
  };
  const tree = toNode(resolved, conversion);
  return conversion.budget < 0 ? [] : tree;
}
