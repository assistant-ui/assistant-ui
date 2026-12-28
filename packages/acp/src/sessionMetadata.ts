import { isRecord } from "@assistant-ui/core/internal";
import type { AcpSessionConfigOption } from "./types";

export function validEntries<T>(
  values: T[] | null | undefined,
  valid: (value: T) => boolean,
): T[] | undefined {
  if (!Array.isArray(values)) return undefined;
  if (values.every(valid)) return values;
  const kept = values.filter(valid);
  return kept.length ? kept : undefined;
}

const isOptionalText = (value: unknown) =>
  value == null || typeof value === "string";

const isChoice = (item: unknown) =>
  isRecord(item) &&
  typeof item.value === "string" &&
  typeof item.name === "string" &&
  isOptionalText(item.description);

export const isConfigOption = (option: AcpSessionConfigOption) => {
  if (
    !isRecord(option) ||
    typeof option.id !== "string" ||
    typeof option.name !== "string" ||
    !isOptionalText(option.category) ||
    !isOptionalText(option.description)
  )
    return false;
  if (option.type === "boolean")
    return typeof option.currentValue === "boolean";
  if (
    option.type !== "select" ||
    typeof option.currentValue !== "string" ||
    !Array.isArray(option.options)
  )
    return false;
  return (
    option.options.every(isChoice) ||
    option.options.every(
      (group: unknown) =>
        isRecord(group) &&
        typeof group.group === "string" &&
        typeof group.name === "string" &&
        Array.isArray(group.options) &&
        group.options.every(isChoice),
    )
  );
};
