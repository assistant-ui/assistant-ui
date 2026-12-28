/** Where an operation applies: object keys and list (or code point) indexes from the tree's root. */
export type StatepatchPath = readonly (string | number)[];

/**
 * Starts the tree over with `value`. On the wire a mount also names its
 * document and protocol; those fields are ignored here.
 */
export type MountOp = { op: "mount"; value: unknown };

/**
 * One statepatch operation:
 *
 * - `mount`: the whole tree is `value`.
 * - `add`: inserts `value` into the list at `path` (the last segment is the
 *   index), or, when that list is a string, inserts the text `value` at that
 *   code point index. An index equal to the length appends. When the last
 *   segment is an object key, sets that key to `value`, as `replace` does.
 * - `replace`: sets the object key or list item at `path` to `value`.
 * - `remove`: deletes the object key, or removes the list item, at `path`.
 */
export type StatepatchOp =
  | MountOp
  | { op: "add"; path: StatepatchPath; value: unknown }
  | { op: "replace"; path: StatepatchPath; value: unknown }
  | { op: "remove"; path: StatepatchPath };
