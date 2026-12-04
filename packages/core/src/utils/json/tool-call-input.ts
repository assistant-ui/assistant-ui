import type { ReadonlyJSONObject } from "assistant-stream/utils";
import { isRecord } from "./is-json";

export const toToolCallArgs = (value: unknown): ReadonlyJSONObject => {
  if (isRecord(value)) return value as ReadonlyJSONObject;
  if (value === undefined) return {};
  return { value } as ReadonlyJSONObject;
};

export const stringifyToolCallInput = (value: unknown): string => {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return "";
  }
};
