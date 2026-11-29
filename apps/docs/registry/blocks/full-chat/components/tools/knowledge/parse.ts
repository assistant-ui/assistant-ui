export type Obj = Record<string, unknown>;

export const obj = (value: unknown): Obj =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Obj)
    : {};

export const str = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

export const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export const list = (value: unknown): Obj[] =>
  Array.isArray(value) ? value.map(obj) : [];

export const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

export function oneOf<T extends string>(
  value: unknown,
  options: readonly T[],
): T | undefined {
  return options.find((option) => option === value);
}

export interface SourceData {
  title: string;
  url?: string | undefined;
  domain?: string | undefined;
  snippet?: string | undefined;
  publishedAt?: string | undefined;
}

export function sources(value: unknown): SourceData[] {
  return list(value).flatMap((item) => {
    const title = str(item["title"]);
    if (!title) return [];
    return [
      {
        title,
        url: str(item["url"]),
        domain: str(item["domain"]),
        snippet: str(item["snippet"]),
        publishedAt: str(item["publishedAt"]),
      },
    ];
  });
}
