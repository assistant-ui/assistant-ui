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
import { Onboarding } from "@/components/assistant-ui/elements/onboarding";
import {
  ghostButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { useStore } from "../../lib/store";
import { CORE_SCENARIOS } from "../../lib/scripted/core";
import { FAMILIES } from "../../lib/tools";
import { cn } from "@/lib/utils";
import { ChatComposer } from "./composer";
import { findOpen, tourStep } from "./overlays";
import { AssistantReply } from "./reply";
import { UserMessage } from "./user-message";
import { iconButton } from "./ui";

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
            <ThreadPrimitive.ScrollToBottom
              aria-label="Scroll to the newest message"
              className={cn(
                ghostButton,
                paper,
                "absolute -top-11 size-8 self-center disabled:invisible",
              )}
            >
              <ArrowDownIcon className="size-4" />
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

const ONBOARDED = "fullchat.onboarded";

const STEPS = [
  {
    title: "Ask anything",
    body: "Type a question, or press / to see everything this assistant can do.",
    example: "Explain how a heat pump works, in plain words.",
  },
  {
    title: "Let it show you",
    body: "Charts, tables, maps, plans and code appear right in the chat when they say it better than words.",
    example: "/chart",
  },
  {
    title: "Stay in control",
    body: "Approve actions before they run, edit any message to try another way, and page through versions.",
    example: "Edit a sent message",
  },
] as const;

const STARTERS = [
  CORE_SCENARIOS[0],
  ...FAMILIES.map((family) => family.scenarios[0]),
].filter((scenario) => scenario !== undefined);

function Welcome() {
  const aui = useAui();
  const step = useStore(tourStep);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(ONBOARDED)) tourStep.set(0);
    } catch {
      // Without storage, skip the tour rather than show it on every visit.
    }
  }, []);

  const finish = () => {
    tourStep.set(null);
    try {
      window.localStorage.setItem(ONBOARDED, "1");
    } catch {
      // The tour simply shows again next time.
    }
  };

  return (
    <div className="my-auto flex flex-col items-center gap-8 pb-8">
      {step !== null && (
        <Onboarding
          steps={STEPS}
          index={step}
          onNext={() =>
            step + 1 < STEPS.length ? tourStep.set(step + 1) : finish()
          }
          onSkip={finish}
        />
      )}
      <EmptyState>
        <EmptyStateGreeting>What can I help with?</EmptyStateGreeting>
        <EmptyStateSuggestions>
          {STARTERS.map((scenario, index) => (
            <EmptyStateSuggestion
              key={scenario.id}
              index={index}
              onClick={() => aui.thread().append(scenario.prompt)}
            >
              {scenario.title}
            </EmptyStateSuggestion>
          ))}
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
      <button
        type="button"
        aria-label="Close find"
        onClick={close}
        className={iconButton}
      >
        <XIcon />
      </button>
    </div>
  );
}
