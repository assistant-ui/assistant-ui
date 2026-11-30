"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  AssistantRuntimeProvider,
  useAui,
  useRemoteThreadListRuntime,
  useAuiState,
  type FeedbackAdapter,
} from "@assistant-ui/react";
import type { UIMessage } from "ai";
import { useEffect, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { loadSent, setPreview, touchChat } from "../../lib/activity";
import { loadChatListPrefs } from "../../lib/chat-list";
import { visit } from "../../lib/visits";
import { savedChats } from "../../lib/saved-chats";
import { loadSettings, settings } from "../../lib/settings";
import { attachments } from "./composer";
import { ChatHeader } from "./header";
import { findOpen, openOverlay, openPage, showChat, usePage } from "./overlays";
import { Page } from "./pages";
import { Panels } from "./panels";
import { ChatSidebar } from "./sidebar";
import { ChatThread } from "./thread";

const isPicture = (part: UIMessage["parts"][number]) =>
  part.type === "file" && part.mediaType.startsWith("image/");

/** The newest request, and the newest picture a follow-up changes; earlier pictures stay on the page instead of going out again. */
function newest(messages: readonly UIMessage[]) {
  const asked = messages.findLast((message) => message.role === "user");
  const pictured = messages.findLast(
    (message) => message.role === "assistant" && message.parts.some(isPicture),
  );
  return [
    ...(pictured
      ? [{ ...pictured, parts: pictured.parts.filter(isPicture).slice(-1) }]
      : []),
    ...(asked ? [asked] : []),
  ];
}

const transport = new AssistantChatTransport({
  api: "/view/blocks/images/api/chat",
  prepareSendMessagesRequest: (options) => ({
    body: {
      ...options.body,
      ...settings.get(),
      id: options.id,
      messages: newest(options.messages),
      trigger: options.trigger,
      messageId: options.messageId,
    },
  }),
});

/** Ratings and their reasons from the reply actions. Send them to your analytics here. */
const feedback: FeedbackAdapter = { submit: () => {} };

const adapters = { attachments, feedback };

/** One chat's runtime; the saved thread list makes one per open chat. */
function useChatThreadRuntime() {
  return useChatRuntime({
    transport,
    adapters,
    unstable_enableMessageQueue: true,
  });
}

export function ChatApp() {
  const runtime = useRemoteThreadListRuntime({
    runtimeHook: useChatThreadRuntime,
    adapter: savedChats,
  });
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<boolean | null>(null);
  const sidebarOpen = open ?? !isMobile;
  const page = usePage();
  const toggleSidebar = () => setOpen(!sidebarOpen);

  useEffect(() => {
    loadSettings();
    loadChatListPrefs();
    loadSent();
  }, []);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ChatActivity />
      <Shortcuts onToggleSidebar={toggleSidebar} />
      <div className="bg-background relative flex h-svh overflow-hidden">
        {sidebarOpen && (
          <ChatSidebar
            overlay={isMobile}
            onClose={() => setOpen(false)}
            onPicked={() => {
              if (isMobile) setOpen(false);
            }}
          />
        )}
        <main className="relative flex min-w-80 flex-1 flex-col">
          {page ? (
            <Page
              page={page}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={toggleSidebar}
            />
          ) : (
            <>
              <ChatHeader
                sidebarOpen={sidebarOpen}
                onToggleSidebar={toggleSidebar}
              />
              <div className="relative flex min-h-0 flex-1">
                <ChatThread />
              </div>
            </>
          )}
        </main>
      </div>
      <Panels onToggleSidebar={toggleSidebar} />
    </AssistantRuntimeProvider>
  );
}

/** Notes when the open chat last had a message, and what it began with. */
function ChatActivity() {
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const page = usePage();
  const count = useAuiState((s) => s.thread.messages.length);
  const first = useAuiState((s) => {
    const message = s.thread.messages.find((entry) => entry.role === "user");
    const part = message?.content.find((entry) => entry.type === "text");
    return part?.type === "text"
      ? part.text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim()
      : "";
  });

  useEffect(() => {
    if (count > 0) touchChat(mainId);
  }, [mainId, count]);

  useEffect(() => {
    if (first) setPreview(mainId, first);
  }, [mainId, first]);

  useEffect(() => {
    visit(page ? { kind: "page", key: page } : { kind: "chat", id: mainId });
  }, [page, mainId]);

  return null;
}

function Shortcuts({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const aui = useAui();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };
      if (key === "k" && event.shiftKey) run(() => openOverlay("search"));
      else if (key === "k") run(() => openOverlay("palette"));
      else if (key === "f" && !event.shiftKey)
        run(() => {
          showChat();
          findOpen.set(true);
        });
      else if (key === "b") run(onToggleSidebar);
      else if (key === "o" && event.shiftKey)
        run(() => {
          aui.threads().switchToNewThread();
          showChat();
        });
      else if (key === "/") run(() => openOverlay("prompts"));
      else if (key === ",") run(() => openPage("images"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aui, onToggleSidebar]);
  return null;
}
