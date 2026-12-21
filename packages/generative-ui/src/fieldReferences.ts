const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const MAX_DEPTH = 64;

const isFieldReference = (
  value: unknown,
): value is { readonly $field: string; readonly fallback?: unknown } =>
  isRecord(value) &&
  typeof value["$field"] === "string" &&
  Object.keys(value).every((key) => key === "$field" || key === "fallback");

/**
 * Whether `value` contains a `{ "$field": name }` or `{ "$field": name, "fallback": value }` reference within 64 levels.
 */
export const hasFieldReference = (value: unknown): boolean => {
  // The depth limit cuts a scan short, so an object met again closer to the root is scanned once more to cover the levels the first pass could not reach.
  const seen = new Map<object, number>();
  const visit = (entry: unknown, depth: number): boolean => {
    if (
      typeof entry !== "object" ||
      entry === null ||
      depth > MAX_DEPTH ||
      (seen.get(entry) ?? Infinity) <= depth
    ) {
      return false;
    }
    if (isFieldReference(entry)) return true;
    seen.set(entry, depth);
    return Object.values(entry).some((item) => visit(item, depth + 1));
  };
  return visit(value, 0);
};

/**
 * Replaces each `{ "$field": name }` reference inside `value` with the own property `name` of `fields`, or with the reference's own `fallback` when that is `undefined`. A reference that still resolves to `undefined` is dropped from its object or array, and a cyclic reference or anything nested deeper than 64 levels is kept as is.
 */
export const resolveFieldReferences = (
  value: unknown,
  fields: Readonly<Record<string, unknown>>,
): unknown => {
  const ancestors = new Set<object>();
  const resolve = (entry: unknown, depth: number): unknown => {
    if (depth > MAX_DEPTH) return entry;
    if (isFieldReference(entry)) {
      const current = Object.hasOwn(fields, entry.$field)
        ? fields[entry.$field]
        : undefined;
      if (current !== undefined) return current;
      return Object.hasOwn(entry, "fallback") ? entry.fallback : undefined;
    }
    if (typeof entry !== "object" || entry === null || ancestors.has(entry)) {
      return entry;
    }
    ancestors.add(entry);
    try {
      if (Array.isArray(entry)) {
        return entry
          .map((item) => resolve(item, depth + 1))
          .filter((item) => item !== undefined);
      }
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(entry)) {
        const resolved = resolve(item, depth + 1);
        if (resolved !== undefined) {
          Object.defineProperty(result, key, {
            value: resolved,
            enumerable: true,
            configurable: true,
            writable: true,
          });
        }
      }
      return result;
    } finally {
      ancestors.delete(entry);
    }
  };
  return resolve(value, 0);
};

/**
 * Returns a copy of `value` in which every object that has the shape of a field reference is left without its `$field` key, so that data copied into an action is not read as a reference when the action fires. A value with no such object inside it comes back unchanged and uncopied.
 */
export const withoutFieldReferences = (value: unknown): unknown => {
  if (!hasFieldReference(value)) return value;
  const strip = (entry: unknown, depth: number): unknown => {
    if (typeof entry !== "object" || entry === null || depth > MAX_DEPTH) {
      return entry;
    }
    if (Array.isArray(entry)) {
      return entry.map((item) => strip(item, depth + 1));
    }
    const reference = isFieldReference(entry);
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(entry)) {
      if (reference && key === "$field") continue;
      Object.defineProperty(result, key, {
        value: strip(item, depth + 1),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return result;
  };
  return strip(value, 0);
};
