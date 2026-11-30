"use client";

import {
  AuiIf,
  ThreadPrimitive,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { ArrowDownIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConversationMap } from "@/components/assistant-ui/elements/conversation-map";
import {
  ConversationSearch,
  type SearchHit,
} from "@/components/assistant-ui/elements/conversation-search";
import {
  EmptyState,
  EmptyStateGreeting,
  EmptyStateSuggestion,
  EmptyStateSuggestions,
} from "@/components/assistant-ui/elements/empty-state";
import { GenerationLoader } from "@/components/assistant-ui/elements/loading-state";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useStore } from "../../lib/store";
import { useToolPrompts } from "../../lib/tool-prompts";
import { cn } from "@/lib/utils";
import { ChatComposer } from "./composer";
import { findOpen, openToolEditor } from "./overlays";
import { AssistantReply } from "./reply";
import { UserMessage } from "./user-message";

export function ChatThread() {
  const viewport = useRef<HTMLDivElement>(null);
  return (
    <ThreadPrimitive.Root className="relative flex h-full min-w-0 flex-1 flex-col">
      <FindBar viewport={viewport} />
      <ThreadPrimitive.Viewport
        ref={viewport}
        className="flex flex-1 flex-col overflow-y-auto px-4"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pt-4">
          <AuiIf condition={(s) => s.thread.isLoading}>
            <OpeningChat />
          </AuiIf>
          <AuiIf condition={(s) => s.thread.isEmpty && !s.thread.isLoading}>
            <Welcome />
          </AuiIf>
          <div className="flex flex-col gap-6 pb-8 empty:hidden">
            <ThreadPrimitive.Messages>
              {({ message }) =>
                message.role === "user" ? <UserMessage /> : <AssistantReply />
              }
            </ThreadPrimitive.Messages>
          </div>
          <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto flex flex-col pb-4">
            <ThreadPrimitive.ScrollToBottom asChild>
              <TooltipIconButton
                tooltip="Scroll to the newest message"
                side="top"
                className={cn(
                  paper,
                  "absolute -top-9 self-center rounded-full disabled:invisible",
                )}
              >
                <ArrowDownIcon />
              </TooltipIconButton>
            </ThreadPrimitive.ScrollToBottom>
            <ChatComposer />
          </ThreadPrimitive.ViewportFooter>
        </div>
      </ThreadPrimitive.Viewport>
      <MapRail viewport={viewport} />
    </ThreadPrimitive.Root>
  );
}

/* Welcome ------------------------------------------------------------ */

function Welcome() {
  const aui = useAui();
  const starters = useToolPrompts().slice(0, 4);
  return (
    <div className="my-auto flex flex-col items-center pb-8">
      <EmptyState>
        <EmptyStateGreeting>Which tool do you need?</EmptyStateGreeting>
        <EmptyStateSuggestions>
          {starters.map((scenario, index) => (
            <EmptyStateSuggestion
              key={scenario.id}
              index={index}
              onClick={() => aui.thread().append(scenario.prompt)}
            >
              {scenario.title}
            </EmptyStateSuggestion>
          ))}
          <EmptyStateSuggestion
            index={starters.length}
            onClick={() => openToolEditor()}
          >
            Make a tool
          </EmptyStateSuggestion>
        </EmptyStateSuggestions>
      </EmptyState>
    </div>
  );
}

/** A saved chat on its way in from the browser's storage. */
function OpeningChat() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 120);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="my-auto flex justify-center pb-8">
      <GenerationLoader label="Opening chat" tick={tick} />
    </div>
  );
}

/* Conversation map --------------------------------------------------- */

const short = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;

const textOf = (content: readonly { type: string; text?: string }[]) =>
  content
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join(" ")
    .replace(/<attachment[\s\S]*?<\/attachment>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** One tick per turn along the side; the turns on screen are deepened. */
function MapRail({
  viewport,
}: {
  viewport: React.RefObject<HTMLDivElement | null>;
}) {
  const turns = useAuiState((s) =>
    s.thread.messages
      .map((message, index) => {
        if (message.role !== "user") return "";
        const reply = s.thread.messages[index + 1];
        return [
          message.id,
          short(textOf(message.content), 48),
          reply ? short(textOf(reply.content), 90) : "",
        ].join("\t");
      })
      .filter(Boolean)
      .join("\n"),
  );
  const entries = useMemo(
    () =>
      turns
        ? turns.split("\n").map((line) => {
            const [id = "", title = "", preview = ""] = line.split("\t");
            return { id, title: title || "Files", preview };
          })
        : [],
    [turns],
  );
  const [visible, setVisible] = useState<readonly string[]>([]);

  useEffect(() => {
    const root = viewport.current;
    if (!root || entries.length < 3) return;
    const shown = new Set<string>();
    const observer = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          const id = (record.target as HTMLElement).dataset["messageId"];
          if (!id) continue;
          if (record.isIntersecting) shown.add(id);
          else shown.delete(id);
        }
        setVisible(
          entries.map((entry) => entry.id).filter((id) => shown.has(id)),
        );
      },
      { root, threshold: 0.2 },
    );
    for (const entry of entries) {
      const element = root.querySelector(
        `[data-message-id="${CSS.escape(entry.id)}"]`,
      );
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [entries, viewport]);

  if (entries.length < 3) return null;
  return (
    <ConversationMap
      className="absolute top-1/2 right-2 hidden -translate-y-1/2 lg:flex"
      entries={entries}
      activeId={visible[0]}
      visibleIds={visible}
      onSelect={(id) =>
        viewport.current
          ?.querySelector(`[data-message-id="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    />
  );
}

/* Find in chat ------------------------------------------------------- */

function FindBar({
  viewport,
}: {
  viewport: React.RefObject<HTMLDivElement | null>;
}) {
  const open = useStore(findOpen);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const corpus = useAuiState((s) =>
    s.thread.messages
      .map(
        (message) =>
          `${message.id}\t${textOf(message.content).replace(/\s+/g, " ")}`,
      )
      .join("\n"),
  );

  const hits = useMemo<SearchHit[]>(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    const found: SearchHit[] = [];
    for (const line of corpus.split("\n")) {
      const tab = line.indexOf("\t");
      const id = line.slice(0, tab);
      const text = line.slice(tab + 1);
      let at = text.toLowerCase().indexOf(needle);
      while (at !== -1 && found.length < 50) {
        found.push({
          id: `${id}:${at}`,
          before: text.slice(Math.max(0, at - 28), at),
          match: text.slice(at, at + needle.length),
          after: text.slice(at + needle.length, at + needle.length + 40),
          position: found.length + 1,
        });
        at = text.toLowerCase().indexOf(needle, at + needle.length);
      }
    }
    return found;
  }, [corpus, query]);

  const index = Math.min(active, Math.max(0, hits.length - 1));
  const current = hits[index]?.id.split(":")[0];

  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) bar.current?.querySelector("input")?.focus();
  }, [open]);

  useEffect(() => {
    if (!current) return;
    viewport.current
      ?.querySelector(`[data-message-id="${CSS.escape(current)}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [current, viewport]);

  if (!open) return null;
  const close = () => {
    findOpen.set(false);
    setQuery("");
  };
  return (
    <div
      ref={bar}
      className="absolute top-2 right-4 left-4 z-10 flex justify-end gap-1 md:left-auto"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
        if (event.key === "Enter") {
          event.preventDefault();
          setActive(
            (index + (event.shiftKey ? -1 : 1) + hits.length) %
              Math.max(1, hits.length),
          );
        }
      }}
    >
      <ConversationSearch
        className="md:w-96"
        query={query}
        hits={hits}
        activeIndex={index}
        onQueryChange={(next) => {
          setQuery(next);
          setActive(0);
        }}
        onStep={(delta) =>
          setActive((index + delta + hits.length) % Math.max(1, hits.length))
        }
      />
      <TooltipIconButton
        tooltip="Close find (Esc)"
        aria-label="Close find"
        onClick={close}
      >
        <XIcon />
      </TooltipIconButton>
    </div>
  );
}
