import { anthropic } from "@ai-sdk/anthropic";
import { cerebras } from "@ai-sdk/cerebras";
import { cohere } from "@ai-sdk/cohere";
import { deepinfra } from "@ai-sdk/deepinfra";
import { deepseek } from "@ai-sdk/deepseek";
import { google } from "@ai-sdk/google";
import { vertex } from "@ai-sdk/google-vertex";
import { groq } from "@ai-sdk/groq";
import { mistral } from "@ai-sdk/mistral";
import { moonshotai } from "@ai-sdk/moonshotai";
import { openai } from "@ai-sdk/openai";
import { xai } from "@ai-sdk/xai";
import {
  APICallError,
  gateway,
  type LanguageModel,
  type TextStreamPart,
  type ToolSet,
} from "ai";
import type { ChatModel } from "./models";

/*
 * Which model the chat route calls. A model runs on its provider with that
 * provider's own key when it is set, and otherwise through the Vercel AI
 * Gateway, which reaches every provider with one key. Server only.
 */

const has = (name: string) => Boolean(process.env[name]);

interface Direct {
  /** The variable to set, as .env.example names it. */
  key: string;
  ready: () => boolean;
  model: (id: string) => LanguageModel;
}

/** AI SDK providers, by Modelpedia's id for them. */
const DIRECT: Record<string, Direct> = {
  openai: {
    key: "OPENAI_API_KEY",
    ready: () => has("OPENAI_API_KEY"),
    model: (id) => openai(id),
  },
  anthropic: {
    key: "ANTHROPIC_API_KEY",
    ready: () => has("ANTHROPIC_API_KEY"),
    model: (id) => anthropic(id),
  },
  google: {
    key: "GOOGLE_GENERATIVE_AI_API_KEY",
    ready: () => has("GOOGLE_GENERATIVE_AI_API_KEY"),
    model: (id) => google(id),
  },
  vertex: {
    key: "GOOGLE_VERTEX_API_KEY",
    // Vertex also runs on a project with Google Cloud credentials instead of a key.
    ready: () => has("GOOGLE_VERTEX_API_KEY") || has("GOOGLE_VERTEX_PROJECT"),
    model: (id) => vertex(id),
  },
  xai: {
    key: "XAI_API_KEY",
    ready: () => has("XAI_API_KEY"),
    model: (id) => xai(id),
  },
  mistral: {
    key: "MISTRAL_API_KEY",
    ready: () => has("MISTRAL_API_KEY"),
    model: (id) => mistral(id),
  },
  groq: {
    key: "GROQ_API_KEY",
    ready: () => has("GROQ_API_KEY"),
    model: (id) => groq(id),
  },
  deepseek: {
    key: "DEEPSEEK_API_KEY",
    ready: () => has("DEEPSEEK_API_KEY"),
    model: (id) => deepseek(id),
  },
  cohere: {
    key: "COHERE_API_KEY",
    ready: () => has("COHERE_API_KEY"),
    model: (id) => cohere(id),
  },
  deepinfra: {
    key: "DEEPINFRA_API_KEY",
    ready: () => has("DEEPINFRA_API_KEY"),
    model: (id) => deepinfra(id),
  },
  cerebras: {
    key: "CEREBRAS_API_KEY",
    ready: () => has("CEREBRAS_API_KEY"),
    model: (id) => cerebras(id),
  },
  moonshot: {
    key: "MOONSHOT_API_KEY",
    ready: () => has("MOONSHOT_API_KEY"),
    model: (id) => moonshotai(id),
  },
};

const GATEWAY_KEY = "AI_GATEWAY_API_KEY";

/** True when any model can run: some provider's key or the gateway key is set. */
export const hasAnyKey = () =>
  has(GATEWAY_KEY) || Object.values(DIRECT).some((entry) => entry.ready());

/** The gateway's id for a model, matched on its list since it spells ids its own way ("claude-fable-5.1"). */
async function gatewayId(model: ChatModel) {
  try {
    const response = await fetch("https://ai-gateway.vercel.sh/v1/models", {
      next: { revalidate: 60 * 60 * 24 },
    });
    if (!response.ok) return undefined;
    const { data } = (await response.json()) as {
      data: { id: string; type?: string }[];
    };
    const plain = (id: string) =>
      id
        .slice(id.lastIndexOf("/") + 1)
        .toLowerCase()
        .replace(/[._]/g, "-");
    const matches = data
      .filter((entry) => entry.type === "language")
      .map((entry) => entry.id)
      .filter((id) => plain(id) === plain(model.id));
    return (
      matches.find((id) => id.startsWith(`${model.provider}/`)) ?? matches[0]
    );
  } catch {
    return undefined;
  }
}

/** The model to call, or why it can't run, worded for the person who picked it. */
export async function languageModel(
  model: ChatModel,
): Promise<{ model: LanguageModel } | { problem: string }> {
  const direct = DIRECT[model.provider];
  if (direct?.ready()) return { model: direct.model(model.id) };
  if (has(GATEWAY_KEY)) {
    const id = await gatewayId(model);
    if (id) return { model: gateway(id) };
    return {
      problem: direct
        ? `${model.name} isn't on the AI Gateway. Add ${direct.key} to .env.local to run it on ${model.providerName}.`
        : `${model.name} isn't on the AI Gateway, and ${model.providerName} has no AI SDK provider in this app.`,
    };
  }
  return {
    problem: direct
      ? `${model.name} runs on ${model.providerName}. Add ${direct.key} or ${GATEWAY_KEY} to .env.local to use it.`
      : `${model.name} runs on ${model.providerName}, which this app reaches through the AI Gateway. Add ${GATEWAY_KEY} to .env.local to use it.`,
  };
}

/** A key the provider turns away, for a bad key or no credits, counts as no key. */
function isKeyRefused(error: unknown): boolean {
  if (!APICallError.isInstance(error)) return false;
  return (
    error.statusCode === 401 ||
    /insufficient_quota/.test(error.responseBody ?? "")
  );
}

/** Waits for the model's first output, and returns null when that is a refused key. */
export async function unlessKeyRefused<TOOLS extends ToolSet>(
  stream: ReadableStream<TextStreamPart<TOOLS>>,
) {
  const reader = stream.getReader();
  const head: TextStreamPart<TOOLS>[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "error" && isKeyRefused(value.error)) {
      await reader.cancel();
      return null;
    }
    head.push(value);
    if (value.type !== "start" && value.type !== "start-step") break;
  }
  return new ReadableStream<TextStreamPart<TOOLS>>({
    start(controller) {
      for (const part of head) controller.enqueue(part);
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}
