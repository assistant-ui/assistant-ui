type TableFormat = {
  kind: "number" | "currency" | "percent" | "date";
  currency?: string;
  decimals?: number;
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const CURRENCY_CODE_PATTERN = /^[A-Za-z]{3}$/;

const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

type FactTrend = "up" | "down" | "flat";

const toRawText = (value: unknown): string =>
  typeof value === "string" ||
  typeof value === "number" ||
  typeof value === "boolean"
    ? String(value)
    : "";

const isTableFormat = (format: unknown): format is TableFormat =>
  format !== null &&
  typeof format === "object" &&
  "kind" in format &&
  (format.kind === "number" ||
    format.kind === "currency" ||
    format.kind === "percent" ||
    format.kind === "date");

const fractionDigits = (decimals: unknown): number | undefined => {
  if (typeof decimals !== "number" || !Number.isFinite(decimals)) {
    return undefined;
  }
  return Math.min(20, Math.max(0, Math.trunc(decimals)));
};

const isCalendarDate = (value: string): boolean => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const daysInMonth =
    month === 2
      ? year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
        ? 29
        : 28
      : [4, 6, 9, 11].includes(month)
        ? 30
        : 31;
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth;
};

const dateFromValue = (value: unknown): Date | undefined => {
  if (typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) {
    return undefined;
  }
  if (!isCalendarDate(value)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

export const factTrend = (delta: unknown, trend: unknown): FactTrend => {
  if (trend === "down" || trend === "flat" || trend === "up") return trend;
  if (typeof delta === "string" && /\d/.test(delta) && !/[1-9]/.test(delta)) {
    return "flat";
  }
  return typeof delta === "string" && /^[-\u2212]/.test(delta) ? "down" : "up";
};

export const formatFactDelta = (delta: string, trend: FactTrend): string => {
  const arrow = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const text =
    trend === "up"
      ? delta.replace(/^\+/, "")
      : trend === "down"
        ? delta.replace(/^[-\u2212]/, "")
        : delta;
  return `${arrow} ${text}`;
};

export const isNumericTableFormat = (format: unknown): boolean =>
  isTableFormat(format) && format.kind !== "date";

// An Intl formatter costs tens of microseconds to construct, and a date formatter also holds tens of kilobytes outside the JavaScript heap that garbage collection reclaims late, so every cell reuses a shared formatter. Dates take two of them.
let utcDateFormatter: Intl.DateTimeFormat | undefined;
let localDateFormatter: Intl.DateTimeFormat | undefined;

const dateFormatter = (utc: boolean): Intl.DateTimeFormat =>
  utc
    ? (utcDateFormatter ??= new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeZone: "UTC",
      }))
    : (localDateFormatter ??= new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
      }));

/** Limits the number formatters kept alive when a spec rotates through many currency codes. */
const NUMBER_FORMATTER_CAP = 500;
const numberFormatters = new Map<string, Intl.NumberFormat>();

const numberFormatter = (
  style: "decimal" | "percent" | "currency",
  decimals: number | undefined,
  currency?: string,
): Intl.NumberFormat => {
  const key = `${style}:${decimals}:${currency}`;
  let formatter = numberFormatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat("en-US", {
      ...(decimals === undefined
        ? {}
        : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
      style,
      ...(currency === undefined ? {} : { currency }),
    });
    if (numberFormatters.size >= NUMBER_FORMATTER_CAP) numberFormatters.clear();
    numberFormatters.set(key, formatter);
  }
  return formatter;
};

export const formatValue = (value: unknown, format: unknown): string => {
  const raw = toRawText(value);
  try {
    if (!isTableFormat(format)) return raw;

    if (format.kind === "date") {
      const date = dateFromValue(value);
      return date === undefined
        ? raw
        : dateFormatter(
            typeof value === "string" && DATE_ONLY_PATTERN.test(value),
          ).format(date);
    }

    if (typeof value !== "number") return raw;

    const decimals = fractionDigits(format.decimals);
    if (format.kind === "currency") {
      // Intl takes a currency code of exactly three ASCII letters, upper or lower case, so any other value stays raw with no throw per cell, and every casing of a code shares one formatter.
      return typeof format.currency === "string" &&
        CURRENCY_CODE_PATTERN.test(format.currency)
        ? numberFormatter(
            "currency",
            decimals,
            format.currency.toUpperCase(),
          ).format(value)
        : raw;
    }
    return numberFormatter(
      format.kind === "percent" ? "percent" : "decimal",
      decimals,
    ).format(value);
  } catch {
    return raw;
  }
};

export const factTone = (
  trend: "up" | "down" | "flat",
  upIsGood: unknown,
): "good" | "bad" | "neutral" => {
  if (trend === "flat") return "neutral";
  const positive = upIsGood !== false;
  const isGood = trend === "up" ? positive : !positive;
  return isGood ? "good" : "bad";
};
