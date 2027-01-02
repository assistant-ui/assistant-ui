// JSON of what a log holds, which can be nested as deep as whoever wrote it liked: an engine's own JSON.stringify gives
// up at some depth, and one such value would keep a whole log from being read.

import type { OutputContentPart } from "../types.ts";

export type Json = Record<string, any>;
export const isObj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined =>
  typeof v === "string" ? v : undefined;
export const num = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

/** The object a text is the JSON of; undefined for anything else, such as a line cut short. */
export function parseObj(text: string): Json | undefined {
  try {
    const value: unknown = JSON.parse(text);
    return isObj(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Stands where a value was nested too deep. */
const NESTED = "[nested too deep]";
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
export function writeJson(
  value: unknown,
  indent?: number,
): { json: string; isWhole: boolean } {
  try {
    return { json: JSON.stringify(value, null, indent), isWhole: true };
  } catch {
    const json = JSON.stringify(shorten(value), null, indent);
    return { json, isWhole: false };
  }
}

export const toJson = (value: unknown, indent?: number) =>
  writeJson(value, indent).json;

/** The value's JSON as an output's text, marked where it isn't whole. */
export function jsonPart(value: unknown, indent?: number): OutputContentPart {
  const { json, isWhole } = writeJson(value, indent);
  return {
    type: "text",
    text: json,
    ...(!isWhole && { truncated_fields: { text: {} } }),
  };
}
