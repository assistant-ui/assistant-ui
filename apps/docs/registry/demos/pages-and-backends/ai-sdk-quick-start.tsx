"use client";

import { useEffect, useRef, useState } from "react";
import {
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  createChatRoute,
  createInPageFetch,
  createTestModel,
} from "./ai-sdk-route";

const FIRST_PROMPT = "What does this page run on?";

const reply = ({
  modelMessages,
  lastUserText,
}: {
  modelMessages: number;
  lastUserText: string;
}) =>
  `This answer came from the /api/chat route in this page. It converted ${modelMessages} model ${
    modelMessages === 1 ? "message" : "messages"
  } with convertToModelMessages, ran streamText on a test model, and streamed back toUIMessageStreamResponse(). You wrote: “${lastUserText}”`;

function SendFirstTurn() {
  const aui = useAui();
  const isLoading = useAuiState((s) => s.thread.isLoading);
  const sent = useRef(false);

  useEffect(() => {
    if (isLoading || sent.current) return;
    sent.current = true;
    aui.thread().append(FIRST_PROMPT);
  }, [aui, isLoading]);

  return null;
}

export function AiSdkQuickStartDemo() {
  const [fetch] = useState(() =>
    createInPageFetch(createChatRoute(createTestModel(reply, 40))),
  );

  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport: new AssistantChatTransport({
      api: "/api/chat",
      fetch,
    }),
  });

  return (
    <figure
      className={cn(
        paper,
        "rounded-document flex h-[32rem] w-full max-w-2xl flex-col overflow-hidden",
      )}
    >
      <figcaption className="border-foreground/10 text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-2.5 text-xs">
        <span className="text-foreground font-mono">app/assistant.tsx</span>
        <span>
          <span className="font-mono">/api/chat</span> runs in this page with an
          AI SDK test model
        </span>
      </figcaption>
      <AssistantRuntimeProvider runtime={runtime}>
        <SendFirstTurn />
        <div className="min-h-0 flex-1">
          <Thread autoFocus={false} />
        </div>
      </AssistantRuntimeProvider>
    </figure>
  );
}
