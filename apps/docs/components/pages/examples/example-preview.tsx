import type { ReactNode } from "react";
import { AltoExample } from "@/components/pages/examples/alto-example";
import { Base } from "@/components/pages/examples/base";
import { ChatGPT } from "@/components/pages/examples/chatgpt";
import { Claude } from "@/components/pages/examples/claude";
import { Gemini } from "@/components/pages/examples/gemini";
import { Grok } from "@/components/pages/examples/grok";
import { ModalChat } from "@/components/pages/examples/modal";
import { Perplexity } from "@/components/pages/examples/perplexity";
import { DemoIframe } from "@/components/pages/docs/demo-iframe";
import { ClickToLoadFrame } from "@/components/pages/examples/click-to-load-frame";
import { DocsRuntimeProvider } from "@/runtimes/docs";
import { getAltoExampleSrc } from "@/lib/alto-examples";
import { getExampleBySlug } from "@/lib/examples";

function ThreadPreview({ children }: { children: ReactNode }) {
  return <DocsRuntimeProvider>{children}</DocsRuntimeProvider>;
}

export function hasExamplePreview(slug: string): boolean {
  if (getExampleBySlug(slug)?.alto) return true;
  switch (slug) {
    case "agentbase":
    case "modal":
    case "chatgpt":
    case "claude":
    case "gemini":
    case "grok":
    case "perplexity":
    case "ai-sdk":
    case "mem0":
    case "stockbroker":
      return true;
    default:
      return false;
  }
}

export function ExamplePreview({ slug }: { slug: string }): ReactNode {
  const item = getExampleBySlug(slug);
  if (item?.alto) {
    const src = getAltoExampleSrc(item.alto);
    if (!src)
      return (
        <p className="text-muted-foreground p-6 text-sm">
          The example isn&apos;t built. Run{" "}
          <code>pnpm build:alto-examples</code> in apps/docs.
        </p>
      );
    return <AltoExample src={src} title={`${item.title} example`} />;
  }
  switch (slug) {
    case "agentbase":
      return item?.liveUrl ? (
        <ClickToLoadFrame
          src={item.liveUrl}
          title={item.title}
          image={item.image}
          imageDark="/screenshot/examples/agentbase-dark.png"
          allow="microphone; clipboard-write"
        />
      ) : null;
    case "modal":
      return (
        <ThreadPreview>
          <ModalChat />
        </ThreadPreview>
      );
    case "chatgpt":
      return (
        <ThreadPreview>
          <ChatGPT />
        </ThreadPreview>
      );
    case "claude":
      return (
        <ThreadPreview>
          <Claude />
        </ThreadPreview>
      );
    case "gemini":
      return (
        <ThreadPreview>
          <Gemini />
        </ThreadPreview>
      );
    case "grok":
      return (
        <ThreadPreview>
          <Grok />
        </ThreadPreview>
      );
    case "perplexity":
      return (
        <ThreadPreview>
          <Perplexity />
        </ThreadPreview>
      );
    case "ai-sdk":
      return (
        <ThreadPreview>
          <Base />
        </ThreadPreview>
      );
    case "mem0":
      return (
        <DemoIframe
          title="Mem0 - ChatGPT with memory demo"
          className="h-full w-full border-none"
          src="https://mem0-4vmi.vercel.app/"
        />
      );
    case "stockbroker":
      return (
        <DemoIframe
          title="Stockbroker example"
          className="h-full w-full border-none"
          src="https://assistant-ui-stockbroker.vercel.app/"
        />
      );
    default:
      return null;
  }
}
