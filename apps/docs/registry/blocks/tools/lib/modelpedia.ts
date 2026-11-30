import { DEFAULT_MODELS, type ChatModel } from "./models";

/*
 * Every active chat model from Modelpedia (https://modelpedia.dev), a free
 * API with no key. The list is fetched at most once a day and trimmed to what
 * the app shows.
 */

const API = "https://api.modelpedia.dev/v1";
const DAY = 60 * 60 * 24;
const PAGE = 500;

interface RawModel {
  id: string;
  name?: string;
  provider?: string;
  created_by?: string;
  family?: string;
  status?: string;
  model_type?: string;
  context_window?: number | null;
  pricing?: { input?: number | null; output?: number | null } | null;
  capabilities?: {
    reasoning?: boolean;
    tool_call?: boolean;
    vision?: boolean;
  } | null;
  modalities?: { input?: string[]; output?: string[] } | null;
}

interface RawPage {
  data: RawModel[];
  meta: { total: number };
}

export interface Provider {
  id: string;
  name: string;
  count: number;
}

export interface Catalog {
  providers: Provider[];
  models: ChatModel[];
}

const get = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${API}${path}`, { next: { revalidate: DAY } });
  if (!response.ok) throw new Error(`Modelpedia ${path}: ${response.status}`);
  return response.json() as Promise<T>;
};

/** Modelpedia's types for models that answer in text; "" is a model with no type given. */
const CHAT_TYPES = new Set(["chat", "reasoning", "code", ""]);
/** Not chat: embeddings, moderation, speech and the like. */
const NOT_CHAT = /embed|moderation|transcri|whisper|tts|rerank|guard/i;
/** A dated snapshot of a model that is also listed under its plain id. */
const SNAPSHOT = /-(\d{4}-\d{2}(-\d{2})?|\d{8})$/;

function isChat(model: RawModel) {
  const input = model.modalities?.input ?? [];
  const output = model.modalities?.output ?? [];
  return (
    CHAT_TYPES.has(model.model_type ?? "") &&
    input.includes("text") &&
    output.length === 1 &&
    output[0] === "text" &&
    !NOT_CHAT.test(model.id)
  );
}

export async function fetchCatalog(): Promise<Catalog> {
  try {
    const [providerList, first] = await Promise.all([
      get<{ data: { id: string; name: string }[] }>("/providers"),
      get<RawPage>(`/models?status=active&limit=${PAGE}&offset=0`),
    ]);
    const rest = await Promise.all(
      Array.from(
        { length: Math.ceil(first.meta.total / PAGE) - 1 },
        (_, index) =>
          get<RawPage>(
            `/models?status=active&limit=${PAGE}&offset=${(index + 1) * PAGE}`,
          ),
      ),
    );
    const names = new Map(
      providerList.data.map((provider) => [provider.id, provider.name]),
    );
    const raw = [first, ...rest].flatMap((page) => page.data).filter(isChat);
    const keys = new Set(raw.map((model) => `${model.provider}/${model.id}`));
    const models = raw
      .filter((model) => {
        const base = model.id.replace(SNAPSHOT, "");
        return base === model.id || !keys.has(`${model.provider}/${base}`);
      })
      .map((model): ChatModel => {
        const provider = model.provider ?? model.created_by ?? "unknown";
        return {
          id: model.id,
          name: model.name ?? model.id,
          provider,
          providerName: names.get(provider) ?? provider,
          family: model.family ?? "",
          contextWindow: model.context_window ?? null,
          inputPerMillion: model.pricing?.input ?? null,
          outputPerMillion: model.pricing?.output ?? null,
          reasoning: Boolean(model.capabilities?.reasoning),
          tools: Boolean(model.capabilities?.tool_call),
          vision: Boolean(model.capabilities?.vision),
        };
      });
    const counts = new Map<string, number>();
    for (const model of models)
      counts.set(model.provider, (counts.get(model.provider) ?? 0) + 1);
    const providers = [...counts.entries()]
      .map(([id, count]) => ({ id, name: names.get(id) ?? id, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { providers, models };
  } catch {
    // Without Modelpedia the app still offers its default models.
    return {
      providers: [
        { id: "openai", name: "OpenAI", count: DEFAULT_MODELS.length },
      ],
      models: [...DEFAULT_MODELS],
    };
  }
}

/** One model by id, and by provider when given, from the cached list. */
export async function lookupModel(
  id: string | undefined,
  provider: string | undefined,
) {
  if (!id) return undefined;
  const { models } = await fetchCatalog();
  return (
    models.find(
      (model) => model.id === id && (!provider || model.provider === provider),
    ) ?? DEFAULT_MODELS.find((model) => model.id === id)
  );
}
