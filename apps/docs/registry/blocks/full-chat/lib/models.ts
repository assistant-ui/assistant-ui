/** A chat model, trimmed from its Modelpedia entry. */
export interface ChatModel {
  id: string;
  name: string;
  /** The provider's id, e.g. `openai`. */
  provider: string;
  providerName: string;
  family: string;
  contextWindow: number | null;
  /** Dollars per million input and output tokens, when published. */
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  reasoning: boolean;
  tools: boolean;
  vision: boolean;
}

/** The models turned on until someone picks others; facts from Modelpedia. */
export const DEFAULT_MODELS: readonly ChatModel[] = [
  {
    id: "gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: "openai",
    providerName: "OpenAI",
    family: "gpt-6.2",
    contextWindow: 1_050_000,
    inputPerMillion: 2,
    outputPerMillion: 10,
    reasoning: true,
    tools: true,
    vision: true,
  },
  {
    id: "gpt-6.2-astra",
    name: "GPT-6.2 Astra",
    provider: "openai",
    providerName: "OpenAI",
    family: "gpt-6.2",
    contextWindow: 1_050_000,
    inputPerMillion: 8,
    outputPerMillion: 40,
    reasoning: true,
    tools: true,
    vision: true,
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    providerName: "OpenAI",
    family: "gpt-6",
    contextWindow: 1_050_000,
    inputPerMillion: 0.1,
    outputPerMillion: 0.5,
    reasoning: true,
    tools: true,
    vision: true,
  },
];

export const DEFAULT_MODEL = DEFAULT_MODELS[0]!;

/** The model with this id among `models`, then the defaults, else a plain stand-in. */
export function findModel(
  id: string | undefined,
  models: readonly ChatModel[] = DEFAULT_MODELS,
): ChatModel {
  return (
    models.find((model) => model.id === id) ??
    DEFAULT_MODELS.find((model) => model.id === id) ??
    (id
      ? {
          ...DEFAULT_MODEL,
          id,
          name: id,
          inputPerMillion: null,
          outputPerMillion: null,
        }
      : DEFAULT_MODEL)
  );
}

const trim = (value: number) => String(Number(value.toFixed(2)));

export const contextLabel = (model: ChatModel) =>
  model.contextWindow === null
    ? "–"
    : model.contextWindow >= 1_000_000
      ? `${trim(model.contextWindow / 1_000_000)}M`
      : `${Math.round(model.contextWindow / 1000)}K`;

export const priceLabel = (model: ChatModel) =>
  model.inputPerMillion === null || model.outputPerMillion === null
    ? "–"
    : `$${trim(model.inputPerMillion)} / $${trim(model.outputPerMillion)}`;

export const capabilityLabels = (model: ChatModel) => [
  ...(model.reasoning ? ["Reasoning"] : []),
  ...(model.tools ? ["Tools"] : []),
  ...(model.vision ? ["Vision"] : []),
];

export const EFFORTS = [
  { key: "low", label: "Low", budget: 2000 },
  { key: "medium", label: "Medium", budget: 8000 },
  { key: "high", label: "High", budget: 24000 },
] as const;

export type Effort = (typeof EFFORTS)[number]["key"];

export const isEffort = (value: unknown): value is Effort =>
  EFFORTS.some((effort) => effort.key === value);
