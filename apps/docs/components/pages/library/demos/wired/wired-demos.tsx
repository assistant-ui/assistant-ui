"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { guardLazy, lazyComponent } from "@/lib/lazy-component";
import { ELEMENT_DEMO_ENTRIES } from "../elements/_registry";

/** Each wired demo by its key under /view, loaded on its own as the demos are. */
export const WIRED_DEMO_COMPONENTS: Record<string, ComponentType> = {
  ...Object.fromEntries(
    ELEMENT_DEMO_ENTRIES.flatMap((entry) =>
      entry.wired ? [[`wired/${entry.slug}`, lazyComponent(entry.wired)]] : [],
    ),
  ),
  "wired/atif-ui-waterfall": guardLazy(
    dynamic(() =>
      import("./atif-ui-waterfall").then((m) => m.WiredAtifWaterfall),
    ),
  ),
  "wired/composer": guardLazy(
    dynamic(() => import("./composer").then((m) => m.WiredComposer)),
  ),
  "wired/draft-restore": guardLazy(
    dynamic(() => import("./draft-restore").then((m) => m.WiredDraftRestore)),
  ),
  "wired/context-breakdown": guardLazy(
    dynamic(() =>
      import("./context-breakdown").then((m) => m.WiredContextBreakdown),
    ),
  ),
  "wired/prompt-library": guardLazy(
    dynamic(() => import("./prompt-library").then((m) => m.WiredPromptLibrary)),
  ),
  "wired/command-palette": guardLazy(
    dynamic(() =>
      import("./command-palette").then((m) => m.WiredCommandPalette),
    ),
  ),
  "wired/chat-panel": guardLazy(
    dynamic(() => import("./chat-panel").then((m) => m.WiredChatPanel)),
  ),
  "wired/empty-state": guardLazy(
    dynamic(() => import("./empty-state").then((m) => m.WiredEmptyState)),
  ),
  "wired/scroll-anchor": guardLazy(
    dynamic(() => import("./scroll-anchor").then((m) => m.WiredScrollAnchor)),
  ),
  "wired/canvas-split": guardLazy(
    dynamic(() => import("./canvas-split").then((m) => m.WiredCanvasSplit)),
  ),
  "wired/connection-state": guardLazy(
    dynamic(() =>
      import("./connection-state").then((m) => m.WiredConnectionState),
    ),
  ),
  "wired/shared-conversation": guardLazy(
    dynamic(() =>
      import("./shared-conversation").then((m) => m.WiredSharedConversation),
    ),
  ),
  "wired/conversation-search": guardLazy(
    dynamic(() =>
      import("./conversation-search").then((m) => m.WiredConversationSearch),
    ),
  ),
  "wired/thread-search": guardLazy(
    dynamic(() => import("./thread-search").then((m) => m.WiredThreadSearch)),
  ),
  "wired/launcher-bubble": guardLazy(
    dynamic(() =>
      import("./launcher-bubble").then((m) => m.WiredLauncherBubble),
    ),
  ),
  "wired/settings-panel": guardLazy(
    dynamic(() => import("./settings-panel").then((m) => m.WiredSettingsPanel)),
  ),
  "wired/onboarding": guardLazy(
    dynamic(() => import("./onboarding").then((m) => m.WiredOnboarding)),
  ),
  "wired/mobile-composer": guardLazy(
    dynamic(() =>
      import("./mobile-composer").then((m) => m.WiredMobileComposer),
    ),
  ),
  "wired/reasoning": guardLazy(
    dynamic(() => import("./reasoning").then((m) => m.WiredReasoning)),
  ),
  "wired/context-display": guardLazy(
    dynamic(() =>
      import("./context-display").then((m) => m.WiredContextDisplay),
    ),
  ),
  "wired/tool-fallback": guardLazy(
    dynamic(() => import("./tool-fallback").then((m) => m.WiredToolFallback)),
  ),
  "wired/tool-group": guardLazy(
    dynamic(() => import("./tool-group").then((m) => m.WiredToolGroup)),
  ),
  "wired/quote": guardLazy(
    dynamic(() => import("./quote").then((m) => m.WiredQuote)),
  ),
  "wired/sources": guardLazy(
    dynamic(() => import("./sources").then((m) => m.WiredSources)),
  ),
  "wired/image": guardLazy(
    dynamic(() => import("./image").then((m) => m.WiredImage)),
  ),
  "wired/file": guardLazy(
    dynamic(() => import("./file").then((m) => m.WiredFile)),
  ),
  "wired/model-selector": guardLazy(
    dynamic(() => import("./model-selector").then((m) => m.WiredModelSelector)),
  ),
  "wired/directive-text": guardLazy(
    dynamic(() => import("./directive-text").then((m) => m.WiredDirectiveText)),
  ),
  "wired/syntax-highlighter": guardLazy(
    dynamic(() =>
      import("./syntax-highlighter").then((m) => m.WiredSyntaxHighlighter),
    ),
  ),
  "wired/shiki-highlighter": guardLazy(
    dynamic(() =>
      import("./shiki-highlighter").then((m) => m.WiredShikiHighlighter),
    ),
  ),
  "wired/mermaid-diagram": guardLazy(
    dynamic(() =>
      import("./mermaid-diagram").then((m) => m.WiredMermaidDiagram),
    ),
  ),
  "wired/generative-ui": guardLazy(
    dynamic(() => import("./generative-ui").then((m) => m.WiredGenerativeUi)),
  ),
  "wired/tooltip-icon-button": guardLazy(
    dynamic(() =>
      import("./tooltip-icon-button").then((m) => m.WiredTooltipIconButton),
    ),
  ),
  "wired/logos": guardLazy(
    dynamic(() => import("./logos").then((m) => m.WiredLogos)),
  ),
  "wired/heat-graph": guardLazy(
    dynamic(() => import("./heat-graph").then((m) => m.WiredHeatGraph)),
  ),
};
