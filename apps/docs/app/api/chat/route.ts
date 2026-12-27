import {
  prepareChatMessages,
  prepareDemoChatMessages,
  lastStepSettings,
  streamDocsChat,
} from "@/lib/ai/chat-route";
import {
  injectQuoteContext,
  unstable_injectInteractableContext as injectInteractableContext,
} from "@assistant-ui/ai-sdk";
import { withAssistantCloudTraceMetadata } from "assistant-cloud/telemetry";
import {
  checkChatRateLimit,
  checkPublicAssistantRateLimit,
  getClientIp,
  recordChatTokens,
  reserveChatTokens,
} from "@/lib/rate-limit";
import { PUBLIC_ASSISTANT_CROSS_ORIGINS } from "@/lib/anonymous-session";
import { checkChatPreflight } from "@/lib/ai/chat-preflight";
import { claimConversation, resolveDemoIdentity } from "@/lib/demo-usage";
import { PUBLIC_ASSISTANT_CONVERSATION_LIMIT_MESSAGE } from "@/lib/public-assistant-errors";
import {
  validateDemoChatInput,
  validateGeneralChatInput,
} from "@/lib/validate-input";
import {
  ChatRequestError,
  estimatePromptTokens,
  readChatRequest,
  stepsUsedInTurn,
} from "@/lib/ai/chat-request";
import {
  captureChatRefusal,
  captureChatTurn,
  classifyChatSurface,
  classifyChatTopic,
  summarizeChatTurn,
} from "@/lib/ai/telemetry";
import {
  chatFileTypes,
  unsupportedChatFileMessage,
} from "@/lib/chat-attachments";
import { resolveChatModel } from "@/lib/ai/provider";
import { getSession, withDocsSession } from "@/lib/accounts-auth";
import { toPublicStreamError } from "@/lib/ai/model-provider-errors";
import { createSearchDocsTool } from "@/lib/ai/search-docs";
import { searchImagesTool } from "@/lib/ai/search-images";
import { AISDKToolkit } from "@assistant-ui/ai-sdk";
import { isExamplePrompt } from "@/lib/chat-example-prompts";
import {
  PLACEHOLDER_MAX_OUTPUT_TOKENS,
  PLACEHOLDER_PROMPT,
  latestUserText,
  placeholderMessages,
  resolvePublicChatPolicy,
} from "@/lib/ai/public-chat-policy";
import docsToolkit from "@/lib/docs-toolkit";
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
} from "ai";

export const maxDuration = 300;

/** Model steps one request may run. The last one answers without tools. */
const MAX_STEPS = 10;
/**
 * Model steps one user turn may run across the requests a browser tool
 * starts (the client sends the conversation again with the tool's result).
 * Once they are spent, a request gets one step, without tools, to answer.
 */
const MAX_TURN_STEPS = 20;

const modelIdOf = (model: unknown): string =>
  typeof model === "object" &&
  model !== null &&
  "modelId" in model &&
  typeof model.modelId === "string"
    ? model.modelId
    : "unknown";

type TokenUsage = {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
};

const tokensOf = (usage: TokenUsage | undefined) =>
  (usage?.inputTokens ?? 0) + (usage?.outputTokens ?? 0);

const aiToolkit = new AISDKToolkit({ toolkit: docsToolkit });

/** The tools the server defines itself, whatever a client sends. */
let serverToolNames: Promise<ReadonlySet<string>> | undefined;
const getServerToolNames = () =>
  (serverToolNames ??= aiToolkit
    .tools()
    .then((tools) => new Set(Object.keys(tools))));

const SEARCH_DOCS_SYSTEM_INSTRUCTION =
  "When the user asks about assistant-ui (its APIs, components, runtimes, setup, or documentation), call search_docs before answering and answer from its results. Cite the pages you used inline as markdown links with their titles. Never cite a page search_docs did not return.";

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  if (!PUBLIC_ASSISTANT_CROSS_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, User-Agent, X-Assistant-UI-Anonymous-Session",
    Vary: "Origin",
  };
}

function withCors(req: Request, response: Response): Response {
  for (const [key, value] of Object.entries(corsHeaders(req))) {
    response.headers.set(key, value);
  }
  return response;
}

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export const POST = withDocsSession(chat);

async function chat(req: Request) {
  try {
    const session = await checkChatPreflight(
      req,
      checkPublicAssistantRateLimit,
      checkChatRateLimit,
    );
    if (session instanceof Response) {
      if (session.status === 429) {
        await captureChatRefusal("rate_limited", classifyChatSurface(req));
      }
      return withCors(req, session);
    }

    // A signed-in client's `system` text and tools stay (the demos define
    // them in the browser), inside the request schema's bounds. A signed-out
    // one runs with the server's prompt (public-chat-policy.ts).
    let request;
    try {
      request = readChatRequest(await req.json());
    } catch (error) {
      const refusal =
        error instanceof ChatRequestError
          ? error
          : error instanceof SyntaxError
            ? new ChatRequestError("invalid_request")
            : null;
      if (!refusal) throw error;
      await captureChatRefusal(refusal.code, classifyChatSurface(req));
      return withCors(req, new Response(refusal.message, { status: 400 }));
    }
    const {
      messages,
      system: rawSystem,
      tools,
      config,
      searchDocs: searchDocsRequested,
      countConversations,
      threadId,
    } = request;
    const surface = classifyChatSurface(req, { countConversations });

    const sameOrigin = req.headers.get("sec-fetch-site") === "same-origin";
    const budgeted = countConversations && !!threadId;
    // The landing page demo draws on the daily conversation budget, and its
    // requests carry the preloaded generative UI guidance and the specs it
    // renders, so only its own requests get a longer system prompt and larger
    // messages, with older tool calls pruned before the model call.
    const demo = budgeted && sameOrigin;

    const inputError = demo
      ? validateDemoChatInput(messages)
      : validateGeneralChatInput(messages);
    if (inputError) {
      await captureChatRefusal("too_large", surface);
      return withCors(req, inputError);
    }

    const signedIn = (await getSession().catch(() => null)) !== null;
    const modelConfig = resolveChatModel(config, { signedIn });
    const modelId = modelIdOf(modelConfig?.model);
    // Earlier messages count too: a model that skips a PDF answers without
    // saying so.
    const readable = chatFileTypes(modelId);
    const unreadable = messages
      .filter((message) => message.role === "user")
      .flatMap((message) => message.parts)
      .find(
        (part) => part.type === "file" && !readable.includes(part.mediaType),
      );
    if (unreadable?.type === "file") {
      await captureChatRefusal("unsupported_file", surface);
      return withCors(
        req,
        new Response(
          unsupportedChatFileMessage(unreadable.mediaType, modelId),
          { status: 400 },
        ),
      );
    }
    const origin = new URL(req.url).origin;

    const policy = signedIn
      ? undefined
      : resolvePublicChatPolicy({
          system: rawSystem,
          tools,
          messages,
          serverTools: await getServerToolNames(),
        });
    if (policy?.kind === "scoped" && policy.droppedTools.length > 0) {
      for (const dropped of policy.droppedTools) {
        console.warn(`[api/chat] dropped client tool ${dropped}`);
      }
    }
    const placeholder = policy?.kind === "placeholder";
    const groundInDocs = searchDocsRequested && sameOrigin && !placeholder;

    // Basic validation: only accept short system prompts to limit abuse surface
    const MAX_SYSTEM_LENGTH = demo ? 40_000 : 4000;
    const system = !policy
      ? [
          rawSystem !== undefined && rawSystem.length <= MAX_SYSTEM_LENGTH
            ? rawSystem
            : undefined,
          groundInDocs ? SEARCH_DOCS_SYSTEM_INSTRUCTION : undefined,
        ]
          .filter(Boolean)
          .join("\n\n")
      : policy.kind === "placeholder"
        ? PLACEHOLDER_PROMPT
        : // The fixed instructions first and the visitor's memories last, so
          // the prompt cache covers everything up to them.
          [
            policy.system,
            groundInDocs ? SEARCH_DOCS_SYSTEM_INSTRUCTION : undefined,
            policy.systemSuffix,
          ]
            .filter(Boolean)
            .join("\n\n");
    const clientTools = !policy
      ? tools
      : policy.kind === "scoped"
        ? policy.tools
        : {};

    const frontendTools = placeholder
      ? {}
      : await aiToolkit.tools({ frontend: clientTools });
    if (groundInDocs && "search_docs" in frontendTools) {
      await captureChatRefusal("invalid_tool", surface);
      return withCors(
        req,
        new Response("search_docs is reserved on this endpoint", {
          status: 400,
        }),
      );
    }

    // Only a surface that renders specs can show photos, so only it gets image search.
    const chatTools =
      "render_spec" in frontendTools
        ? { ...frontendTools, search_images: searchImagesTool }
        : frontendTools;

    // A placeholder answer reads only the latest question, cut short, so a
    // script's long conversation costs little input either.
    const prunedMessages = placeholder
      ? placeholderMessages(messages)
      : await (demo ? prepareDemoChatMessages : prepareChatMessages)(
          injectInteractableContext(injectQuoteContext(messages)),
          chatTools,
        );

    // Every docs surface shares this route, so only the one that opts in draws
    // on the budget, and only after the deterministic rejections, so a request
    // that was never going to run cannot spend a slot. The transport sends the
    // thread id, so the day counts conversations rather than turns.
    if (budgeted) {
      const identity = await resolveDemoIdentity(session.id);
      const { allowed, usage } = await claimConversation(
        identity,
        threadId,
        getClientIp(req),
      );
      if (!allowed) {
        await captureChatRefusal("rate_limited", surface);
        return withCors(
          req,
          new Response(PUBLIC_ASSISTANT_CONVERSATION_LIMIT_MESSAGE, {
            status: 429,
            headers: {
              "Retry-After": String(
                Math.max(1, Math.ceil((usage.resetAt - Date.now()) / 1_000)),
              ),
            },
          }),
        );
      }
    }

    // A turn's steps are counted across the requests its browser tools start,
    // and the last step a request may run answers without tools, so a turn
    // never ends on a tool call that would send it again.
    const stepsUsed = stepsUsedInTurn(messages);
    const stepBudget = placeholder
      ? 1
      : Math.min(MAX_STEPS, Math.max(1, MAX_TURN_STEPS - stepsUsed));

    // Each step is charged its prompt when it starts and the rest of its
    // usage when it ends, so a step an abort or an error cuts off still
    // counts. The first prompt is reserved here, before the model is called;
    // a later step's prompt is at least the one before it, except a last step
    // sent without tools, which stays charged for them.
    const firstPrompt = estimatePromptTokens(
      system,
      prunedMessages,
      clientTools,
    );
    const reserveResponse = await reserveChatTokens(req, firstPrompt);
    if (reserveResponse) {
      if (reserveResponse.status === 429) {
        await captureChatRefusal("rate_limited", surface);
      }
      return withCors(req, reserveResponse);
    }
    let prepaid = firstPrompt;
    const used = { inputTokens: 0, outputTokens: 0 };

    const latestQuestion = latestUserText(messages);
    const topic = isExamplePrompt(latestQuestion)
      ? "example_prompt"
      : classifyChatTopic(latestQuestion);
    let turnLogged = false;
    const logTurn = (
      ended: "finished" | "error" | "aborted",
      steps: Parameters<typeof summarizeChatTurn>[0]["steps"],
      usage?: {
        inputTokens?: number | undefined;
        outputTokens?: number | undefined;
      },
    ) => {
      if (turnLogged) return;
      turnLogged = true;
      return captureChatTurn({
        surface,
        model: modelId,
        ...summarizeChatTurn({ steps, stepBudget, ended }),
        step_budget: stepBudget,
        continuation: stepsUsed > 0 ? 1 : 0,
        client_tools: Object.keys(tools).length,
        client_system: rawSystem ? 1 : 0,
        access: !policy
          ? "signed_in"
          : policy.kind === "placeholder"
            ? "placeholder"
            : policy.example
              ? "example"
              : "scoped",
        demo: policy?.kind === "scoped" ? policy.demo : "none",
        topic,
        input_tokens: usage?.inputTokens,
        output_tokens: usage?.outputTokens,
      });
    };

    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        const { result, messageMetadata } = streamDocsChat(
          req,
          modelConfig,
          {
            spanName: "general_chat",
            source: "general_chat",
            properties: { surface },
          },
          {
            ...(system ? { system } : {}),
            messages: prunedMessages,
            maxOutputTokens: placeholder
              ? PLACEHOLDER_MAX_OUTPUT_TOKENS
              : modelConfig.reasoning
                ? 16384
                : 4096,
            stopWhen: stepCountIs(stepBudget),
            prepareStep: ({ stepNumber, messages }) =>
              stepNumber >= stepBudget - 1 && !placeholder
                ? lastStepSettings(system, modelId, messages)
                : undefined,
            onStepStart: async ({ steps }) => {
              const previous = steps.at(-1);
              if (!previous) return;
              prepaid = previous.usage.inputTokens ?? 0;
              await recordChatTokens(req, prepaid);
            },
            onStepEnd: async ({ usage }) => {
              used.inputTokens += usage.inputTokens ?? 0;
              used.outputTokens += usage.outputTokens ?? 0;
              const rest = tokensOf(usage) - prepaid;
              prepaid = 0;
              await recordChatTokens(req, rest);
            },
            onEnd: ({ steps }) => logTurn("finished", steps, used),
            onAbort: ({ steps }) => logTurn("aborted", steps, used),
            onError: async ({ error }) => {
              console.error(error);
              await logTurn("error", [], used);
            },
            tools: groundInDocs
              ? {
                  ...chatTools,
                  search_docs: createSearchDocsTool({ writer, origin }),
                }
              : chatTools,
          },
        );

        writer.merge(
          result.toUIMessageStream({
            originalMessages: messages,
            sendReasoning: true,
            messageMetadata: withAssistantCloudTraceMetadata(messageMetadata),
            onError: toPublicStreamError,
          }),
        );
      },
      onError: toPublicStreamError,
    });

    const response = createUIMessageStreamResponse({ stream });

    return withCors(req, response);
  } catch (e) {
    console.error("[api/chat]", e);
    return withCors(req, new Response("Request failed", { status: 500 }));
  }
}
