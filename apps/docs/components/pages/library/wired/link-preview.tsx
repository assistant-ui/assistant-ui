"use client";

import { useState } from "react";
import { LinkPreview } from "@/components/assistant-ui/elements/link-preview";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const FIND_TENTHS = 14;

type Link = {
  prompt: string;
  reply: string;
  href: string;
  title?: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  siteName?: string;
  favicon?: string;
};

const LINKS: readonly Link[] = [
  {
    prompt: "Send me the Open Canvas repo",
    reply:
      "Here it is. It is the open source take on Canvas, built on LangGraph.",
    href: "https://github.com/langchain-ai/open-canvas",
    title: "Open Canvas",
    description: "OSS implementation of ChatGPT's Canvas.",
    image: "/screenshot/open-canvas.png",
    imageAlt: "Open Canvas editing a document beside its chat",
    siteName: "GitHub",
  },
  {
    prompt: "Link the AI SDK example",
    reply: "This one shows chat persistence with the AI SDK.",
    href: "https://www.assistant-ui.com/examples/ai-sdk",
    title: "AI SDK",
    description: "Chat persistence with AI SDK.",
    image: "/screenshot/examples/ai-sdk.png",
    imageAlt: "The AI SDK example chat",
    siteName: "assistant-ui",
    favicon: "/favicon/icon.svg",
  },
  {
    prompt: "Where are the asyncio task docs?",
    reply:
      "The Python docs have them. The page had no preview, so only its address shows.",
    href: "https://docs.python.org/3/library/asyncio-task.html",
  },
];

const linkFor = (prompt: string): Link =>
  LINKS.find((link) => link.prompt === prompt) ?? {
    prompt,
    reply: "The docs cover this best.",
    href: "https://www.assistant-ui.com/docs",
    title: "Getting started",
    description: "Build a chat UI from composable primitives.",
    siteName: "assistant-ui",
    favicon: "/favicon/icon.svg",
  };

const STATUS = {
  idle: ["Waiting", "No link has been asked for yet."],
  finding: ["Finding", "The page is fetched so it can be unfurled."],
  done: [
    "Unfurled",
    "The link shows its title and preview, so you can tell before opening it.",
  ],
  stopped: ["Stopped", "The link was stopped before it was found."],
} as const;

/** Ask for a link and get it back unfurled, with enough to decide whether to open it. */
export function WiredLinkPreview() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    link: Link;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    FIND_TENTHS,
  );
  const finding = run !== null && !run.stopped && tick < FIND_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : finding
        ? "finding"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={LINKS.map((link) => link.prompt)}
      placeholder="Or ask for another link"
      hint="Ask for a link and it comes back unfurled."
      prompt={run?.link.prompt ?? null}
      running={finding}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          link: linkFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "finding" ? (
          <p className="text-muted-foreground text-sm">Fetching the page</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the link was found.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.link.reply}
            </p>
            <LinkPreview
              href={run.link.href}
              layout={look === "compact" ? "compact" : "card"}
              title={run.link.title}
              description={run.link.description}
              image={run.link.image}
              imageAlt={run.link.imageAlt}
              siteName={run.link.siteName}
              favicon={run.link.favicon}
              className="fade-in slide-in-from-bottom-1 animate-in duration-500"
            />
          </>
        ))}
    </WiredThread>
  );
}
