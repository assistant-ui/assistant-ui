// JSON of what a log holds, which can be nested as deep as whoever wrote it liked: an engine's own JSON.stringify gives
// up at some depth, and one such value would keep a whole log from being read.

/** Stands where a value was nested too deep. */
export const NESTED = "[nested too deep]";
const DEPTH = 100;

/** The value down to 100 levels, each string in it as `text` gives it. */
export function shorten(
  value: unknown,
  text: (value: string) => string = (string) => string,
  depth = DEPTH,
): unknown {
  if (typeof value === "string") return text(value);
  if (typeof value !== "object" || value === null) return value;
  if (depth === 0) return NESTED;
  const inner = (one: unknown) => shorten(one, text, depth - 1);
  return Array.isArray(value)
    ? value.map(inner)
    : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, inner(v)]));
}

/** The value's JSON; where the engine can't write it whole, down to 100 levels. */
export function toJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return JSON.stringify(shorten(value));
  }
}
