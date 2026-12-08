"use client";

import { LinkPreview } from "@/components/assistant-ui/elements/link-preview";

type Look = { variant?: "card" | "compact" };

export function LinkPreviewLive({ variant = "card" }: Look) {
  if (variant === "compact") {
    return (
      <LinkPreview
        href="https://www.assistant-ui.com/examples/ai-sdk"
        title="AI SDK"
        description="Chat persistence with AI SDK."
        image="/screenshot/examples/ai-sdk.png"
        imageAlt="The AI SDK example chat"
        siteName="assistant-ui"
        favicon="/favicon/icon.svg"
        layout="compact"
      />
    );
  }
  return (
    <div className="w-full max-w-60">
      <LinkPreview
        href="https://github.com/langchain-ai/open-canvas"
        title="Open Canvas"
        description="OSS implementation of ChatGPT's Canvas."
        image="/screenshot/open-canvas.png"
        imageAlt="Open Canvas editing a document beside its chat"
        siteName="GitHub"
      />
    </div>
  );
}

export function LinkPreviewNoImage({ variant = "card" }: Look) {
  return (
    <LinkPreview
      layout={variant}
      href="https://www.assistant-ui.com/docs/runtimes/custom/external-store"
      title="ExternalStoreRuntime"
      description="Bring your own state management for messages and threads."
      siteName="assistant-ui"
      favicon="/favicon/icon.svg"
    />
  );
}

export function LinkPreviewUrlOnly({ variant = "card" }: Look) {
  return (
    <LinkPreview
      layout={variant}
      href="https://docs.python.org/3/library/asyncio-task.html"
    />
  );
}

export function LinkPreviewLongText({ variant = "card" }: Look) {
  return (
    <LinkPreview
      layout={variant}
      href="https://github.com/langchain-ai/open-canvas"
      title="Open Canvas: an open source web application for collaborating with agents to better write documents, inspired by OpenAI's Canvas"
      description="Open Canvas lets you write documents and code side by side with an agent, keeps memory across sessions, starts from existing content, and supports custom quick actions and reflections that persist between conversations."
      image="/screenshot/open-canvas.png"
      imageAlt="Open Canvas editing a document beside its chat"
      siteName="GitHub"
    />
  );
}
