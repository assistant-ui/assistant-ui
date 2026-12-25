import { openai } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import {
  answersToolApproval,
  readChatRequest,
  toolApprovalSecret,
} from "../chat-request";
import { isAllowedRequestContext } from "../request-context";

export const maxDuration = 30;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const request = await readChatRequest(req);
  if ("error" in request) {
    return Response.json({ error: request.error }, { status: 400 });
  }
  const { messages, system } = request;

  const approvalSecret = toolApprovalSecret();
  if (approvalSecret === undefined && answersToolApproval(messages)) {
    return Response.json(
      { error: "Set TOOL_APPROVAL_SECRET to use tool approvals." },
      { status: 500 },
    );
  }

  const aiSDKTools = { ...request.frontendTools };
  const result = streamText({
    abortSignal: req.signal,
    model: openai.responses("gpt-6-luna"),
    messages: await convertToModelMessages(messages, { tools: aiSDKTools }),
    instructions: system,
    tools: aiSDKTools,
    experimental_toolApprovalSecret: approvalSecret,
    providerOptions: {
      openai: {
        reasoningEffort: "low",
        reasoningSummary: "auto",
      },
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      sendReasoning: true,
      onError: (error) =>
        error instanceof Error ? error.message : String(error),
      messageMetadata: ({ part }) => {
        if (part.type === "finish") {
          return {
            usage: part.totalUsage,
          };
        }
        if (part.type === "finish-step") {
          return {
            modelId: part.response.modelId,
          };
        }
        return undefined;
      },
    }),
  });
}
