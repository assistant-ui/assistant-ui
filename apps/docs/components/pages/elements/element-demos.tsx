"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { guardLazy, lazyComponent } from "@/lib/lazy-component";
import {
  ELEMENT_DEMO_ENTRIES,
  type ElementDemos,
} from "@/components/pages/library/demos/elements/_registry";
import { GENERATIVE_ELEMENTS } from "@/lib/generative-elements";

/**
 * Every element demo, keyed by slug, and each variant by `slug/variant-key`.
 * Each entry is its own `next/dynamic` import, so a page bundles only the demos
 * it renders and still server-renders them, guarded so a demo whose chunk
 * fails to load renders nothing wherever it is used. A server-side map would not split:
 * Turbopack puts every client module a page can reach into that page's chunks.
 * `element-demos.test.tsx` fails on a missing or stray key.
 */
const HANDWRITTEN_DEMOS: Record<string, ComponentType> = {
  composer: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer").then((m) => m.ComposerDemo),
    ),
  ),
  "composer-slash-commands": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-slash").then(
        (m) => m.ComposerSlashDemo,
      ),
    ),
  ),
  "composer-mentions": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-mentions").then(
        (m) => m.ComposerMentionsDemo,
      ),
    ),
  ),
  "composer-attachments": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-attachments").then(
        (m) => m.ComposerAttachmentsDemo,
      ),
    ),
  ),
  "composer-model-picker": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-models").then(
        (m) => m.ComposerModelsDemo,
      ),
    ),
  ),
  "composer-voice": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-voice").then(
        (m) => m.ComposerVoiceDemo,
      ),
    ),
  ),
  "composer-context": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/composer-context").then(
        (m) => m.ComposerContextDemo,
      ),
    ),
  ),
  "draft-restore": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/draft-restore").then(
        (m) => m.DraftRestoreDemo,
      ),
    ),
  ),
  "context-breakdown": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/context-breakdown").then(
        (m) => m.ContextBreakdownDemo,
      ),
    ),
  ),
  "prompt-library": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/prompt-library").then(
        (m) => m.PromptLibraryDemo,
      ),
    ),
  ),
  "command-palette": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/command-palette").then(
        (m) => m.CommandPaletteDemo,
      ),
    ),
  ),
  "chat-panel": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/chat-panel").then(
        (m) => m.ChatPanelDemo,
      ),
    ),
  ),
  "empty-state": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/empty-state").then(
        (m) => m.EmptyStateDemo,
      ),
    ),
  ),
  "scroll-anchor": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/scroll-anchor").then(
        (m) => m.ScrollAnchorDemo,
      ),
    ),
  ),
  "canvas-split": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/canvas-split").then(
        (m) => m.CanvasSplitDemo,
      ),
    ),
  ),
  "connection-state": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/connection-state").then(
        (m) => m.ConnectionStateDemo,
      ),
    ),
  ),
  "shared-conversation": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/shared-conversation").then(
        (m) => m.SharedConversationDemo,
      ),
    ),
  ),
  "conversation-search": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/conversation-search").then(
        (m) => m.ConversationSearchDemo,
      ),
    ),
  ),
  "thread-search": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/thread-search").then(
        (m) => m.ThreadSearchDemo,
      ),
    ),
  ),
  "launcher-bubble": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/launcher-bubble").then(
        (m) => m.LauncherBubbleDemo,
      ),
    ),
  ),
  "settings-panel": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/settings-panel").then(
        (m) => m.SettingsPanelDemo,
      ),
    ),
  ),
  onboarding: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/onboarding").then(
        (m) => m.OnboardingDemo,
      ),
    ),
  ),
  "mobile-composer": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/mobile-composer").then(
        (m) => m.MobileComposerDemo,
      ),
    ),
  ),
  thread: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/thread").then(
        (m) => m.AuiThreadDemo,
      ),
    ),
  ),
  "assistant-modal": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/assistant-modal").then(
        (m) => m.AuiAssistantModalDemo,
      ),
    ),
  ),
  "assistant-sidebar": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/assistant-sidebar").then(
        (m) => m.AuiAssistantSidebarDemo,
      ),
    ),
  ),
  "thread-list": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/thread-list").then(
        (m) => m.AuiThreadListDemo,
      ),
    ),
  ),
  "thread-list/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/thread-list").then(
        (m) => m.AuiThreadListDemo,
      ),
    ),
  ),
  "thread-list/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/thread-list").then(
        (m) => m.ThreadListDemo,
      ),
    ),
  ),
  "thread-list-sidebar": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/thread-list-sidebar").then(
        (m) => m.AuiThreadListSidebarDemo,
      ),
    ),
  ),
  orb: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/voice").then(
        (m) => m.AuiVoiceDemo,
      ),
    ),
  ),
  "orb/session": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/voice").then(
        (m) => m.AuiVoiceDemo,
      ),
    ),
  ),
  "orb/states": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/voice-states").then(
        (m) => m.AuiVoiceStatesDemo,
      ),
    ),
  ),
  "orb/palettes": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/voice-palettes").then(
        (m) => m.AuiVoicePalettesDemo,
      ),
    ),
  ),
  reasoning: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/reasoning").then(
        (m) => m.AuiReasoningDemo,
      ),
    ),
  ),
  "reasoning/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/reasoning").then(
        (m) => m.AuiReasoningDemo,
      ),
    ),
  ),
  "reasoning/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/reasoning-panel").then(
        (m) => m.ReasoningPanelDemo,
      ),
    ),
  ),
  "message-timing": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/message-timing").then(
        (m) => m.AuiMessageTimingDemo,
      ),
    ),
  ),
  "message-timing/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/message-timing").then(
        (m) => m.AuiMessageTimingDemo,
      ),
    ),
  ),
  "message-timing/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-timing").then(
        (m) => m.MessageTimingDemo,
      ),
    ),
  ),
  "conversation-map": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/conversation-map").then(
        (m) => m.AuiConversationMapDemo,
      ),
    ),
  ),
  "conversation-map/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/conversation-map").then(
        (m) => m.AuiConversationMapDemo,
      ),
    ),
  ),
  "conversation-map/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/conversation-map").then(
        (m) => m.ConversationMapDemo,
      ),
    ),
  ),
  "context-display": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/context-display").then(
        (m) => m.AuiContextDisplayDemo,
      ),
    ),
  ),
  "mcp-config": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/mcp-config").then(
        (m) => m.AuiMcpConfigDemo,
      ),
    ),
  ),
  attachment: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/attachment").then(
        (m) => m.AuiAttachmentDemo,
      ),
    ),
  ),
  "attachment/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/attachment").then(
        (m) => m.AuiAttachmentDemo,
      ),
    ),
  ),
  "attachment/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-attachment").then(
        (m) => m.MessageAttachmentDemo,
      ),
    ),
  ),
  "follow-up-suggestions": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/follow-up-suggestions").then(
        (m) => m.AuiFollowUpSuggestionsDemo,
      ),
    ),
  ),
  "follow-up-suggestions/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/follow-up-suggestions").then(
        (m) => m.AuiFollowUpSuggestionsDemo,
      ),
    ),
  ),
  "follow-up-suggestions/pills": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/suggestions").then(
        (m) => m.SuggestionsDemo,
      ),
    ),
  ),
  "follow-up-suggestions/list": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/suggestions").then(
        (m) => m.SuggestionsListDemo,
      ),
    ),
  ),
  "tool-fallback": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tool-fallback").then(
        (m) => m.AuiToolFallbackDemo,
      ),
    ),
  ),
  "tool-fallback/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tool-fallback").then(
        (m) => m.AuiToolFallbackDemo,
      ),
    ),
  ),
  "tool-fallback/receipt": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tool-fallback-receipt").then(
        (m) => m.AuiToolFallbackReceiptDemo,
      ),
    ),
  ),
  "tool-group": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tool-group").then(
        (m) => m.AuiToolGroupDemo,
      ),
    ),
  ),
  "tool-group/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tool-group").then(
        (m) => m.AuiToolGroupDemo,
      ),
    ),
  ),
  "tool-group/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/tool-group").then(
        (m) => m.ToolGroupDemo,
      ),
    ),
  ),
  quote: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/quote").then(
        (m) => m.AuiQuoteDemo,
      ),
    ),
  ),
  "quote/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/quote").then(
        (m) => m.AuiQuoteDemo,
      ),
    ),
  ),
  "quote/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/quote-reply").then(
        (m) => m.QuoteReplyDemo,
      ),
    ),
  ),
  sources: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/sources").then(
        (m) => m.AuiSourcesDemo,
      ),
    ),
  ),
  "sources/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/sources").then(
        (m) => m.AuiSourcesDemo,
      ),
    ),
  ),
  "sources/variants": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/sources-variants").then(
        (m) => m.AuiSourcesVariantsDemo,
      ),
    ),
  ),
  "sources/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/sources").then((m) => m.SourcesDemo),
    ),
  ),
  image: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/image").then(
        (m) => m.AuiImageDemo,
      ),
    ),
  ),
  file: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/file").then((m) => m.AuiFileDemo),
    ),
  ),
  "model-selector": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/model-selector").then(
        (m) => m.AuiModelSelectorDemo,
      ),
    ),
  ),
  "model-selector/runtime": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/model-selector").then(
        (m) => m.AuiModelSelectorDemo,
      ),
    ),
  ),
  "model-selector/static": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/model-picker").then(
        (m) => m.ModelPickerDemo,
      ),
    ),
  ),
  "composer-trigger-popover": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/composer-trigger-popover").then(
        (m) => m.AuiComposerTriggerPopoverDemo,
      ),
    ),
  ),
  "directive-text": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/directive-text").then(
        (m) => m.AuiDirectiveTextDemo,
      ),
    ),
  ),
  "markdown-text": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/markdown-text").then(
        (m) => m.AuiMarkdownTextDemo,
      ),
    ),
  ),
  "syntax-highlighter": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/syntax-highlighter").then(
        (m) => m.AuiSyntaxHighlighterDemo,
      ),
    ),
  ),
  "shiki-highlighter": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/shiki-highlighter").then(
        (m) => m.AuiShikiHighlighterDemo,
      ),
    ),
  ),
  "mermaid-diagram": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/mermaid-diagram").then(
        (m) => m.AuiMermaidDiagramDemo,
      ),
    ),
  ),
  "generative-ui": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/generative-ui").then(
        (m) => m.AuiGenerativeUIDemo,
      ),
    ),
  ),
  "tooltip-icon-button": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/tooltip-icon-button").then(
        (m) => m.AuiTooltipIconButtonDemo,
      ),
    ),
  ),
  logos: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/logos").then(
        (m) => m.AuiLogosDemo,
      ),
    ),
  ),
  "heat-graph": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/aui/heat-graph").then(
        (m) => m.AuiHeatGraphDemo,
      ),
    ),
  ),
};

export const generativeDemoName = (templateSlug: string) =>
  `Generative${templateSlug
    .split("-")
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join("")}Demo`;

function lookDemo(
  entry: ElementDemos,
  look: ElementDemos["looks"][number],
): ComponentType {
  return lazyComponent(() =>
    entry.demo(look.demo).then((Demo) => {
      const Look = () => <Demo variant={look.key} />;
      return Look;
    }),
  );
}

/** The demos of the elements in the one list: the first look under the slug, and each look under `slug/key` when there are several. */
const LISTED_DEMOS: Record<string, ComponentType> = Object.fromEntries(
  ELEMENT_DEMO_ENTRIES.flatMap((entry) => {
    const looks = entry.looks.map(
      (look) => [`${entry.slug}/${look.key}`, lookDemo(entry, look)] as const,
    );
    return [[entry.slug, looks[0]![1]], ...(looks.length > 1 ? looks : [])];
  }),
);

export const ELEMENT_DEMOS: Record<string, ComponentType> = {
  ...HANDWRITTEN_DEMOS,
  ...LISTED_DEMOS,
  ...Object.fromEntries(
    GENERATIVE_ELEMENTS.map((entry) => {
      const name = generativeDemoName(entry.templateSlug);
      return [
        entry.slug,
        guardLazy(
          dynamic(() =>
            import("@/components/demo/elements/generative-demos").then(
              (m) => m[name as keyof typeof m] as ComponentType,
            ),
          ),
        ),
      ];
    }),
  ),
};

/** One element's demo; `demo` is its slug, or `slug/variant-key` for a variant. */
export function ElementDemo({ demo }: { demo: string }) {
  const Demo = ELEMENT_DEMOS[demo];
  if (!Demo) throw new Error(`Missing element demo: ${demo}`);
  return <Demo />;
}
