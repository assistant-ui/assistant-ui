/* What the next picture is made with: OpenAI's image model, its size and its quality. */

export const MODELS = [
  {
    id: "gpt-image-2.6-flare",
    name: "GPT Image 2.6 Flare",
    short: "Flare",
    detail: "Fast",
  },
  {
    id: "gpt-image-2.6-sunburst",
    name: "GPT Image 2.6 Sunburst",
    short: "Sunburst",
    detail: "Detailed",
  },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];

/** Sides are multiples of 16, as the model needs. */
export const SIZES = [
  { key: "square", label: "Square", size: "1024x1024", ratio: "1 / 1" },
  { key: "portrait", label: "Portrait", size: "1024x1536", ratio: "2 / 3" },
  { key: "landscape", label: "Landscape", size: "1536x1024", ratio: "3 / 2" },
] as const;

export type SizeKey = (typeof SIZES)[number]["key"];

export const QUALITIES = [
  { key: "low", label: "Low", detail: "Quickest" },
  { key: "medium", label: "Medium", detail: "Balanced" },
  { key: "high", label: "High", detail: "Finest" },
] as const;

export type QualityKey = (typeof QUALITIES)[number]["key"];

export const isModel = (value: unknown): value is ModelId =>
  MODELS.some((entry) => entry.id === value);
export const isSize = (value: unknown): value is SizeKey =>
  SIZES.some((entry) => entry.key === value);
export const isQuality = (value: unknown): value is QualityKey =>
  QUALITIES.some((entry) => entry.key === value);

export const modelOf = (id: ModelId) =>
  MODELS.find((entry) => entry.id === id) ?? MODELS[0];
export const sizeOf = (key: SizeKey) =>
  SIZES.find((entry) => entry.key === key) ?? SIZES[0];
