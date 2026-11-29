export interface ChatModel {
  id: string;
  name: string;
  family: string;
  context: string;
  price: string;
  capabilities: readonly string[];
  /** Dollars per million input and output tokens, for the cost meter. */
  inputPerMillion: number;
  outputPerMillion: number;
  /** Whether the model thinks before answering. */
  reasoning: boolean;
}

export const MODELS: readonly ChatModel[] = [
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    family: "OpenAI",
    context: "400K",
    price: "$1.25 / $10",
    capabilities: ["Reasoning", "Tools", "Vision"],
    inputPerMillion: 1.25,
    outputPerMillion: 10,
    reasoning: true,
  },
  {
    id: "gpt-6-astra",
    name: "GPT-6 Astra",
    family: "OpenAI",
    context: "400K",
    price: "$0.25 / $2",
    capabilities: ["Tools", "Vision", "Fast"],
    inputPerMillion: 0.25,
    outputPerMillion: 2,
    reasoning: false,
  },
];

export const DEFAULT_MODEL = MODELS[0]!;

export const findModel = (id: string | undefined) =>
  MODELS.find((model) => model.id === id) ?? DEFAULT_MODEL;

export const EFFORTS = [
  { key: "low", label: "Low", budget: 2000 },
  { key: "medium", label: "Medium", budget: 8000 },
  { key: "high", label: "High", budget: 24000 },
] as const;

export type Effort = (typeof EFFORTS)[number]["key"];

export const isEffort = (value: unknown): value is Effort =>
  EFFORTS.some((effort) => effort.key === value);
