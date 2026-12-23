export { isRecord } from "../equalData";

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const asString = (value: unknown): string =>
  typeof value === "string" ? value : "";

export const asTextValue = (value: unknown): string =>
  typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : asString(value);

export const asFiniteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
