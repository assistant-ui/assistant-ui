"use client";

import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import {
  AssistantRuntimeProvider,
  ThreadPrimitive,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { useEffect, useRef, useState } from "react";
import {
  ChatPanel,
  ChatPanelComposer,
  ChatPanelMessages,
  ChatPanelTyping,
} from "@/components/assistant-ui/elements/chat-panel";
import { LauncherBubble } from "@/components/assistant-ui/elements/launcher-bubble";
import { MessagePair } from "@/components/assistant-ui/elements/message-pair";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { createStore, useStore } from "../../lib/store";
import { cn } from "@/lib/utils";

const transport = new AssistantChatTransport({
  api: "/blocks/demos/full-chat/api/help",
});

const PROMPTS = [
  "How do slash commands work?",
  "Can I talk instead of typing?",
  "How do I try another answer?",
  "Can I share a chat?",
  "Where do I change the model?",
];

/** Whether the help launcher is open. The sidebar's Help row opens it too. */
export const helpOpen = createStore(false);

/** A small help assistant in the corner, on its own thread, for questions about the app. */
export function HelpWidget() {
  const runtime = useChatRuntime({ transport });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Launcher />
    </AssistantRuntimeProvider>
  );
}

function Launcher() {
  const aui = useAui();
  const open = useStore(helpOpen);
  const started = useAuiState((s) => !s.thread.isEmpty);
  const [chatting, setChatting] = useState(false);
  const replies = useAuiState(
    (s) =>
      s.thread.messages.filter((message) => message.role === "assistant")
        .length,
  );
  const [seen, setSeen] = useState(0);
  const unread = open ? 0 : Math.max(0, replies - seen);

  useEffect(() => {
    // Opening the launcher reads everything in it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setSeen(replies);
  }, [open, replies]);

  const ask = (text: string) => {
    setChatting(true);
    aui.thread().append(text);
  };

  return (
    <div
      className={cn(
        "fixed end-4 bottom-4 z-40 flex flex-col items-end gap-2.5 max-md:hidden",
        open && "w-[min(22rem,calc(100vw-2rem))]",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") helpOpen.set(false);
      }}
    >
      {open && (chatting || started) && <HelpChat onSend={ask} />}
      <LauncherBubble
        className="max-w-none"
        open={open && !(chatting || started)}
        unread={unread}
        greeting="Questions about the app?"
        prompts={PROMPTS.slice(0, 3)}
        onToggle={() => helpOpen.set(!open)}
        onPick={ask}
        onStart={() => setChatting(true)}
      />
    </div>
  );
}

function HelpChat({ onSend }: { onSend: (text: string) => void }) {
  const end = useRef<HTMLDivElement>(null);
  const asked = useAuiState((s) =>
    s.thread.messages
      .filter((message) => message.role === "user")
      .map((message) =>
        message.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join(" "),
      )
      .join("\n"),
  );
  const running = useAuiState((s) => s.thread.isRunning);
  const left = PROMPTS.filter((prompt) => !asked.split("\n").includes(prompt));
  const waiting = useAuiState((s) => {
    const last = s.thread.messages.at(-1);
    return (
      s.thread.isRunning &&
      (last?.role !== "assistant" || last.content.length === 0)
    );
  });
  const count = useAuiState((s) => s.thread.messages.length);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count, waiting, running]);

  return (
    <ChatPanel className="h-[26rem] max-h-[60vh] max-w-none">
      <ChatPanelMessages className="min-h-0 overflow-y-auto">
        <ThreadPrimitive.Messages>
          {({ message }) => (message.role === "user" ? <Turn /> : null)}
        </ThreadPrimitive.Messages>
        {waiting && <ChatPanelTyping />}
        {!running && left.length > 0 && (
          <Suggestions
            className="max-w-none"
            variant="list"
            suggestions={left}
            selectedSuggestion={null}
            cycle={left.length}
            onSuggestion={onSend}
          />
        )}
        <div ref={end} />
      </ChatPanelMessages>
      <ChatPanelComposer
        placeholder="Ask anything in the main chat"
        onSend={() => {
          helpOpen.set(false);
          document.querySelector<HTMLElement>("[data-composer-input]")?.focus();
        }}
      />
    </ChatPanel>
  );
}

/** One question and its answer, drawn as a Message pair. */
function Turn() {
  const aui = useAui();
  const question = useAuiState((s) =>
    s.message.content
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" "),
  );
  const answer = useAuiState((s) => {
    const index = s.thread.messages.findIndex(
      (message) => message.id === s.message.id,
    );
    const reply = s.thread.messages[index + 1];
    if (reply?.role !== "assistant") return "";
    const text = reply.content
      .map((part) => (part.type === "text" ? part.text : ""))
      .join(" ");
    return `${reply.id}\t${reply.status?.type === "running" ? 1 : 0}\t${text}`;
  });
  const [replyId = "", running = "0", text = ""] = answer.split("\t");
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <MessagePair
      className="max-w-none"
      variant="flat"
      userMessage={question}
      words={words}
      visibleWords={words.length}
      streaming={running === "1" || !replyId}
      onCopy={() => void navigator.clipboard.writeText(text).catch(() => {})}
      onRegenerate={() => {
        if (replyId) aui.thread().message({ id: replyId }).reload();
      }}
    />
  );
}
