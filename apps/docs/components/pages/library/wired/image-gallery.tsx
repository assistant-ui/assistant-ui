"use client";

import { useState } from "react";
import {
  ImageGallery,
  type GalleryImage,
} from "@/components/assistant-ui/elements/image-gallery";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const FIND_TENTHS = 14;

type Request = {
  prompt: string;
  reply: string;
  images: readonly GalleryImage[];
};

const REQUESTS: readonly Request[] = [
  {
    prompt: "Show apps built with assistant-ui",
    reply: "Five apps built on assistant-ui. Open one to see it larger.",
    images: [
      {
        id: "inconvo",
        src: "/screenshot/inconvo.png",
        alt: "Inconvo answering a question from a database",
        caption: "Build AI agents that answer questions from your databases.",
        source: { label: "Inconvo", url: "https://inconvo.com/" },
      },
      {
        id: "helicone",
        src: "/screenshot/helicone.png",
        alt: "Helicone's observability dashboard",
        caption: "Open-source LLM observability and gateway platform.",
        source: { label: "Helicone", url: "https://www.helicone.ai/" },
      },
      {
        id: "open-canvas",
        src: "/screenshot/open-canvas.png",
        alt: "Open Canvas editing a document beside its chat",
        caption: "Open-source collaborative writing interface with AI.",
        source: {
          label: "Open Canvas",
          url: "https://opencanvas.langchain.com/",
        },
      },
      {
        id: "stockbroker",
        src: "/screenshot/stockbroker.png",
        alt: "LangGraph Stockbroker confirming a trade",
        caption: "AI assistant for researching public company financials.",
        source: {
          label: "LangGraph Stockbroker",
          url: "https://github.com/assistant-ui/assistant-ui-stockbroker",
        },
      },
      {
        id: "coreviz",
        src: "/screenshot/coreviz.png",
        alt: "CoreViz searching a photo library",
        caption: "Search and analyze photos and videos with natural language.",
        source: { label: "CoreViz", url: "https://coreviz.io/" },
      },
    ],
  },
  {
    prompt: "Show chat UIs I could start from",
    reply: "Four familiar chat layouts, each one an example you can copy.",
    images: [
      {
        id: "chatgpt",
        src: "/screenshot/examples/chatgpt.png",
        alt: "A ChatGPT-style chat",
        caption: "ChatGPT layout",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/chatgpt",
        },
      },
      {
        id: "claude",
        src: "/screenshot/examples/claude.png",
        alt: "A Claude-style chat",
        caption: "Claude layout",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/claude",
        },
      },
      {
        id: "gemini",
        src: "/screenshot/examples/gemini.png",
        alt: "A Gemini-style chat",
        caption: "Gemini layout",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/gemini",
        },
      },
      {
        id: "grok",
        src: "/screenshot/examples/grok.png",
        alt: "A Grok-style chat",
        caption: "Grok layout",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/grok",
        },
      },
    ],
  },
];

const requestFor = (prompt: string): Request =>
  REQUESTS.find((request) => request.prompt === prompt) ?? {
    prompt,
    reply: "These two examples come closest.",
    images: [
      {
        id: "generative-ui",
        src: "/screenshot/examples/generative-ui.png",
        alt: "Tool results drawn as components in a chat",
        caption: "Generative UI",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/generative-ui",
        },
      },
      {
        id: "artifacts",
        src: "/screenshot/examples/artifacts.png",
        alt: "A chat with an artifact panel beside it",
        caption: "Artifacts",
        source: {
          label: "assistant-ui",
          url: "https://www.assistant-ui.com/examples/artifacts",
        },
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "No pictures have been asked for yet."],
  finding: ["Finding", "The images are gathered before they are shown."],
  done: [
    "Shown",
    "The images sit in a grid. Open one to page through them full size.",
  ],
  stopped: ["Stopped", "The search was stopped before any image came back."],
} as const;

/** Ask to see examples and get them back as a gallery you can open and page through. */
export function WiredImageGallery() {
  const [run, setRun] = useState<{
    id: number;
    request: Request;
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
      starters={REQUESTS.map((request) => request.prompt)}
      placeholder="Or ask for other examples"
      hint="Ask to see examples and they come back as a gallery."
      prompt={run?.request.prompt ?? null}
      running={finding}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          request: requestFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "finding" ? (
          <p className="text-muted-foreground text-sm">Finding images</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before any image came back.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.request.reply}
            </p>
            <ImageGallery
              key={run.id}
              images={run.request.images}
              maxVisible={4}
              className="fade-in slide-in-from-bottom-1 animate-in duration-500"
            />
          </>
        ))}
    </WiredThread>
  );
}
