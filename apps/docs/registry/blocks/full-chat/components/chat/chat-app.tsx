"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Tools,
  useAui,
  useAuiEvent,
  useRemoteThreadListRuntime,
  useAuiState,
  WebSpeechDictationAdapter,
  WebSpeechSynthesisAdapter,
  type AssistantRuntime,
  type FeedbackAdapter,
  type ThreadMessage,
} from "@assistant-ui/react";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { useEffect, useMemo, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  clearChatStatus,
  loadSent,
  setChatStatus,
  setPreview,
  touchChat,
  type ChatStatus,
} from "../../lib/activity";
import { useStore } from "../../lib/store";
import { canvas } from "../../lib/canvas";
import { loadChatListPrefs } from "../../lib/chat-list";
import { loadMarketplace } from "@/registry/blocks/marketplace-page/lib/marketplace";
import {
  loadMemories,
  memories,
  rememberFacts,
} from "@/registry/blocks/memories-page/lib/memories";
import {
  disabledTools,
  loadToolSettings,
} from "@/registry/blocks/tools-page/lib/tool-settings";
import { visit } from "../../lib/visits";
import { findModel } from "../../lib/models";
import { takeNextModel } from "../../lib/next-model";
import { savedChats } from "../../lib/saved-chats";
import { loadSettings, settings } from "../../lib/settings";
import { BackgroundDelivery } from "./activity";
import { CanvasPane } from "./canvas-pane";
import { attachments } from "./composer";
import { ChatHeader } from "./header";
import { HelpWidget } from "./help-widget";
import {
  findOpen,
  openOverlay,
  openPrompts,
  openSettings,
  showChat,
  usePage,
} from "./overlays";
import { Page } from "./pages";
import { Panels } from "./panels";
import { ChatSidebar } from "./sidebar";
import { ChatThread } from "./thread";
import { useMadeToolkit } from "../tools/made";

const transport = new AssistantChatTransport({
  api: "/view/blocks/full-chat/api/chat",
  body: () => {
    const current = settings.get();
    const model = findModel(takeNextModel() ?? current.model, current.models);
    return {
      model: model.id,
      provider: model.provider,
      effort: current.effort,
      temperature: current.temperature,
      systemPrompt: current.systemPrompt,
      memories: current.memory
        ? memories.get().memories.map((memory) => memory.text)
        : [],
      disabledTools: [...disabledTools.get()],
    };
  },
});

/** Ratings and their reasons from the reply actions. Send them to your analytics here. */
const feedback: FeedbackAdapter = { submit: () => {} };

/** One chat's runtime; the saved thread list makes one per open chat. */
function useChatThreadRuntime() {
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
  return useChatRuntime({
    transport,
    adapters,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    unstable_enableMessageQueue: true,
  });
}

export function ChatApp() {
  const runtime = useRemoteThreadListRuntime({
    runtimeHook: useChatThreadRuntime,
    adapter: savedChats,
  });
  const toolkit = useMadeToolkit();
  const config = useMemo(
    () => AuiConfig({ tools: Tools({ toolkit }) }),
    [toolkit],
  );
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<boolean | null>(null);
  const sidebarOpen = open ?? !isMobile;
  const document = useStore(canvas);
  const page = usePage();
  const toggleSidebar = () => setOpen(!sidebarOpen);

  // An artifact needs the room, so on a narrow window opening one folds the sidebar away.
  useEffect(
    () =>
      canvas.subscribe(() => {
        if (canvas.get() && window.innerWidth < 1280) setOpen(false);
      }),
    [],
  );

  useEffect(() => {
    loadSettings();
    loadChatListPrefs();
    loadMarketplace();
    loadMemories();
    loadToolSettings();
    loadSent();
  }, []);

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <ChatActivity runtime={runtime} />
      <BackgroundDelivery />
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
        {document && !page && <CanvasPane overlay={isMobile} />}
      </div>
      <Panels onToggleSidebar={toggleSidebar} />
      <HelpWidget />
    </AssistantRuntimeProvider>
  );
}

/** How a run ended, from the status of its last message. */
function statusOf(status: ThreadMessage["status"] | undefined): ChatStatus {
  if (status?.type === "requires-action") return "needs-you";
  if (status?.type === "incomplete" && status.reason !== "cancelled")
    return "failed";
  return "unread";
}

/** Facts a reply's `remember` calls added or changed; ones it says were known before are left alone. */
function rememberedIn(message: ThreadMessage | undefined): string[] {
  if (message?.role !== "assistant") return [];
  return message.content.flatMap((part) => {
    if (part.type !== "tool-call" || part.toolName !== "remember") return [];
    const facts = (part.args as { facts?: unknown }).facts;
    if (!Array.isArray(facts)) return [];
    return facts.flatMap((fact: { text?: unknown; change?: unknown }) =>
      typeof fact.text === "string" && fact.change !== "existing"
        ? [fact.text]
        : [],
    );
  });
}

/** Notes when the open chat last had a message, what it began with, and how runs ended unseen. */
function ChatActivity({ runtime }: { runtime: AssistantRuntime }) {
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

  // Every chat's run, open or not, reports here when it ends.
  useAuiEvent({ scope: "*", event: "thread.runEnd" }, ({ threadId }) => {
    const last = runtime.threads.getById(threadId).getState().messages.at(-1);
    if (settings.get().memory) {
      const facts = rememberedIn(last);
      if (facts.length > 0) {
        const item = runtime.threads.getItemById(threadId).getState();
        rememberFacts(facts, {
          ...(item.remoteId ? { chatId: item.remoteId } : {}),
          ...(item.title ? { title: item.title } : {}),
        });
      }
    }
    if (page === null && threadId === mainId) return;
    setChatStatus(threadId, statusOf(last?.status));
  });

  useEffect(() => {
    if (page === null) clearChatStatus(mainId);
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
      else if (key === "/") run(openPrompts);
      else if (key === ",") run(() => openSettings());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aui, onToggleSidebar]);
  return null;
}
