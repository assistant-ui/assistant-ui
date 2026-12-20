import { openai } from "@ai-sdk/openai";
import { frontendTools } from "@assistant-ui/ai-sdk";
import { convertToModelMessages, streamText } from "ai";
import { z } from "zod";
import {
  isAllowedRequestContext,
  parseChatRequestPayload,
} from "./validation.mjs";

const toolDefinitionSchema = z.object({
  description: z.string().optional(),
  parameters: z.record(z.string(), z.unknown()),
  providerOptions: z.record(z.string(), z.unknown()).optional(),
});

const chatRequestSchema = z.object({
  messages: z.array(z.any()),
  system: z.string().optional(),
  tools: z.record(z.string(), toolDefinitionSchema).optional(),
});

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const schemaResult = chatRequestSchema.safeParse(rawBody);
  const parsed = parseChatRequestPayload(
    schemaResult.success ? schemaResult.data : rawBody,
  );
  if (!schemaResult.success || !parsed.ok) {
    return Response.json(
      { error: parsed.ok ? "Invalid chat request payload." : parsed.error },
      { status: 400 },
    );
  }

  const { messages, system, tools } = parsed.data;
  let aiSDKTools: ReturnType<typeof frontendTools>;
  let modelMessages: Awaited<ReturnType<typeof convertToModelMessages>>;
  try {
    aiSDKTools = {
      ...frontendTools(
        (tools ?? {}) as Parameters<typeof frontendTools>[0],
      ),
    };
    modelMessages = await convertToModelMessages(
      messages as Parameters<typeof convertToModelMessages>[0],
      { tools: aiSDKTools },
    );
  } catch {
    return Response.json(
      { error: "Invalid chat request tools or messages payload." },
      { status: 400 },
    );
  }

  const result = streamText({
    abortSignal: req.signal,
    model: openai("gpt-6-luna"),
    messages: modelMessages,
    system,
    tools: aiSDKTools,
  });
  return result.toUIMessageStreamResponse();
}
