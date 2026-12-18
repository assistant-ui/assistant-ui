import { itemPointer, type ExpressionContext } from "./expressions";
import { getAtPointer } from "./pointer";
import type { Spec, SpecElement } from "./types";

/** What the children of a `repeat` read about their item. */
export type RepeatScope = Pick<
  ExpressionContext,
  "item" | "index" | "itemPath"
>;

/** The element ids in a slot, where `default` is `children`; a value that is not a list counts as no ids. */
export const childIdsOf = (element: SpecElement, slot: string): string[] => {
  const ids: unknown =
    slot === "default" ? element.children : element.slots?.[slot];
  return Array.isArray(ids) ? ids : [];
};

/** A JSON Pointer for a state path written with or without its leading slash. */
export const safePointer = (path: string) =>
  path.startsWith("/") || path === "" ? path : `/${path}`;

export function exceedsRenderBudget(spec: Spec, state: unknown): boolean {
  if (!spec?.elements || typeof spec.elements !== "object") return false;
  const ancestors = new Set<string>();
  // Each visit contributes at least 1 to the root's total, so once the walk has
  // made more than 5000 visits the result is decided, on whichever level.
  let visits = 0;
  const count = (id: unknown, depth: number): number => {
    if (++visits > 5000) return 5001;
    if (typeof id !== "string") return 1;
    if (depth > 64) return 5001;
    if (ancestors.has(id) || !Object.hasOwn(spec.elements, id)) return 1;
    const element = spec.elements[id];
    if (
      !element ||
      typeof element !== "object" ||
      typeof element.type !== "string"
    )
      return 1;
    ancestors.add(id);
    let total = 1;
    const children = childIdsOf(element, "default");
    const repeat = element.repeat;
    const repeating = repeat && typeof repeat.path === "string";
    const items = repeating
      ? getAtPointer(state, safePointer(repeat.path))
      : undefined;
    const copies = repeating ? (Array.isArray(items) ? items.length : 0) : 1;
    if (copies) {
      let perItem = 0;
      for (const child of children) {
        perItem += count(child, depth + 1);
        if (perItem > 5000) break;
      }
      total += Math.max(repeating ? 1 : 0, perItem) * copies;
    }
    if (total <= 5000) {
      for (const [slot, ids] of Object.entries(element.slots ?? {})) {
        if (slot === "default" || !Array.isArray(ids)) continue;
        for (const child of ids) {
          total += count(child, depth + 1);
          if (total > 5000) break;
        }
        if (total > 5000) break;
      }
    }
    ancestors.delete(id);
    return total;
  };
  return count(spec.root, 1) > 5000;
}

/**
 * The items a `repeat` renders its children for, each with its key (the
 * item's `key` field when it holds a string, number or boolean, else its
 * index) and the scope its children read, or
 * `undefined` when the state at `path` is not an array.
 */
export function repeatItems(
  repeat: { path: string; key?: string },
  state: unknown,
): { key: string; scope: RepeatScope }[] | undefined {
  const items = getAtPointer(state, safePointer(repeat.path));
  if (!Array.isArray(items)) return undefined;
  const field = typeof repeat.key === "string" ? repeat.key : "";
  return items.map((item: unknown, index) => {
    const id =
      field && item && typeof item === "object"
        ? (item as Record<string, unknown>)[field]
        : undefined;
    const isId =
      typeof id === "string" ||
      typeof id === "number" ||
      typeof id === "boolean";
    return {
      key: String(isId ? id : index),
      scope: { item, index, itemPath: itemPointer(repeat.path, index) },
    };
  });
}
