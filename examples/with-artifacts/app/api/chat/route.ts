import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
} from "ai";
import type { UIMessage } from "ai";
import {
  AISDKToolkit,
  unstable_injectInteractableContext,
  type AISDKToolkitToolsOptions,
} from "@assistant-ui/ai-sdk";
import toolkit from "../../toolkit";

// Refuses cross-origin browser requests so another origin cannot spend this app's model key or drive its tools. This is not authentication: add your own before you deploy the app publicly.
function isAllowedRequestContext(req: Request) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite !== null) {
    return fetchSite === "same-origin" || fetchSite === "none";
  }

  const origin = req.headers.get("origin");
  if (origin === null) return true;

  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}

export const maxDuration = 30;

const aiToolkit = new AISDKToolkit({ toolkit });

type FrontendToolDefs = NonNullable<AISDKToolkitToolsOptions["frontend"]>;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const {
    messages,
    tools: clientTools,
  }: {
    messages: UIMessage[];
    tools?: FrontendToolDefs;
  } = await req.json();

  const tools = await aiToolkit.tools({
    ...(clientTools && { frontend: clientTools }),
  });

  const result = streamText({
    abortSignal: req.signal,
    // A plain model string: the AI SDK's default provider resolves it (the
    // Vercel AI Gateway, or Alto's AI when the docs run the app).
    model: "openai/gpt-6-luna",
    instructions:
      "You create functional HTML artifacts. When the user requests a webpage, interface, visualization, or other visual content, call the artifact tool with a short title and a complete HTML document. When an artifact already exists and the user requests a change, call update_artifact with its id and only the fields that changed. Do not put artifact HTML in a code block.",
    messages: await convertToModelMessages(
      unstable_injectInteractableContext(messages),
      { tools },
    ),
    stopWhen: isStepCount(10),
    tools,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
