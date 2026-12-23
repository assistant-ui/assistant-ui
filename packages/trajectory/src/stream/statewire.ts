// Writes a trajectory's statepatch into a statewire document. A statewire client's state then holds the tree,
// sharing every node that didn't change.
import { append } from "statewire/host";
import { applyStatepatch, type StatepatchOp } from "unist-util-statepatch";

type Draft = Record<string | number, unknown>;

const UNSAFE =
  "trajectory: a statepatch key or path cannot name __proto__, constructor or prototype";

/**
 * Writes `ops` into a statewire host's state draft at `parent[key]`, so its clients receive them as the same
 * operations: text added at a string's end goes through statewire's `append` (one `add`, not a `replace` of the
 * string), an item added at a list's end is one `add`, and a removed list item one `remove`.
 */
export function writeStatepatch(
  parent: object,
  key: string | number,
  ops: readonly StatepatchOp[],
) {
  if (key === "__proto__" || key === "constructor" || key === "prototype")
    throw new Error(UNSAFE);
  const holder = parent as Draft;
  const at = (path: readonly (string | number)[]) => {
    let value: unknown = holder[key];
    for (const seg of path) {
      if (seg === "__proto__" || seg === "constructor" || seg === "prototype")
        throw new Error(UNSAFE);
      value = (value as Draft)[seg];
    }
    return value as Draft;
  };
  for (const op of ops) {
    if (op.op === "mount" || op.path.length === 0) {
      if (op.op === "remove")
        throw new Error("trajectory: cannot remove the tree");
      holder[key] = op.value;
      continue;
    }
    const last = op.path[op.path.length - 1]!;
    if (last === "__proto__" || last === "constructor" || last === "prototype")
      throw new Error(UNSAFE);
    if (op.op === "add") {
      const owner = op.path.length === 1 ? holder : at(op.path.slice(0, -2));
      const field = op.path.length === 1 ? key : op.path[op.path.length - 2]!;
      if (
        field === "__proto__" ||
        field === "constructor" ||
        field === "prototype"
      )
        throw new Error(UNSAFE);
      const target = owner[field];
      if (typeof target === "string") {
        if (last === [...target].length)
          append(
            owner as Record<typeof field, string>,
            field,
            op.value as string,
          );
        else
          owner[field] = applyStatepatch(target, [
            { op: "add", path: [last], value: op.value },
          ]);
        continue;
      }
      const list = target as unknown[];
      if (last === list.length) list[list.length] = op.value;
      else list.splice(last as number, 0, op.value);
      continue;
    }
    const container = at(op.path.slice(0, -1));
    // A list item deleted from a statewire draft is spliced out, as one remove.
    if (op.op === "remove") delete container[last];
    else container[last] = op.value;
  }
}
