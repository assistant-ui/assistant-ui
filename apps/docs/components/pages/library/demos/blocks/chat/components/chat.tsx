"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
  WebSpeechDictationAdapter,
  WebSpeechSynthesisAdapter,
  type FeedbackAdapter,
} from "@assistant-ui/react";
import { PanelLeftIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { touchChat } from "../lib/chat-times";
import { getModel } from "../lib/model-choice";
import { attachments } from "./chat-composer";
import { CHAT_SIDEBAR_ID, ChatSidebar } from "./chat-sidebar";
import { ChatThread } from "./chat-thread";

const transport = new AssistantChatTransport({
  api: "/blocks/demos/chat/api/chat",
  body: () => ({ model: getModel() }),
});

/** Ratings from the reply actions. Send them to your analytics here. */
const feedback: FeedbackAdapter = { submit: () => {} };

export function Chat() {
  const adapters = useMemo(
    () =>
      typeof window === "undefined"
        ? { attachments, feedback }
        : {
            attachments,
            feedback,
            speech: new WebSpeechSynthesisAdapter(),
            ...(WebSpeechDictationAdapter.isSupported()
              ? { dictation: new WebSpeechDictationAdapter() }
              : {}),
          },
    [],
  );
  const runtime = useChatRuntime({ transport, adapters });
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<boolean | null>(null);
  const sidebarOpen = open ?? !isMobile;

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AutoTitle />
      <div className="relative flex h-full">
        {sidebarOpen && (
          <ChatSidebar
            overlay={isMobile}
            onClose={() => setOpen(false)}
            onPicked={() => {
              if (isMobile) setOpen(false);
            }}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-2 px-3">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={sidebarOpen ? "Hide chats" : "Show chats"}
              aria-expanded={sidebarOpen}
              aria-controls={CHAT_SIDEBAR_ID}
              onClick={() => setOpen(!sidebarOpen)}
              className="text-muted-foreground"
            >
              <PanelLeftIcon />
            </Button>
            <ChatTitle />
          </header>
          <div className="min-h-0 flex-1">
            <ChatThread />
          </div>
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}

function ChatTitle() {
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.title ?? "",
  );
  return (
    <h1 className="text-muted-foreground truncate text-sm">
      {title || "New chat"}
    </h1>
  );
}

const shorten = (text: string) =>
  text.length > 40 ? `${text.slice(0, 40).trimEnd()}…` : text;

/** Names a chat after its first message, and notes when it last had one. */
function AutoTitle() {
  const aui = useAui();
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const count = useAuiState((s) => s.thread.messages.length);
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.title ?? "",
  );
  const ready = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.status === "regular",
  );
  const first = useAuiState((s) => {
    const message = s.thread.messages.find((entry) => entry.role === "user");
    const part = message?.content.find((entry) => entry.type === "text");
    return part?.type === "text"
      ? part.text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim()
      : "";
  });

  // A chat can be renamed only once its first message has set it up.
  useEffect(() => {
    if (ready && !title && first)
      aui.threads().item("main").rename(shorten(first));
  }, [aui, ready, title, first]);

  useEffect(() => {
    if (count > 0) touchChat(mainId);
  }, [mainId, count]);

  return null;
}
