"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { guardLazy } from "@/lib/lazy-component";

/** Each wired demo by its key under /view, loaded on its own as the demos are. */
export const WIRED_DEMO_COMPONENTS: Record<string, ComponentType> = {
  "wired/loading-state": guardLazy(
    dynamic(() => import("./loading-state").then((m) => m.WiredLoadingState)),
  ),
  "wired/trace": guardLazy(
    dynamic(() => import("./trace").then((m) => m.WiredTrace)),
  ),
  "wired/atif-ui-waterfall": guardLazy(
    dynamic(() =>
      import("./atif-ui-waterfall").then((m) => m.WiredAtifWaterfall),
    ),
  ),
  "wired/terminal-block": guardLazy(
    dynamic(() => import("./terminal-block").then((m) => m.WiredTerminalBlock)),
  ),
  "wired/thinking-indicator": guardLazy(
    dynamic(() =>
      import("./thinking-indicator").then((m) => m.WiredThinkingIndicator),
    ),
  ),
  "wired/streaming-text": guardLazy(
    dynamic(() => import("./streaming-text").then((m) => m.WiredStreamingText)),
  ),
  "wired/typing-indicator": guardLazy(
    dynamic(() =>
      import("./typing-indicator").then((m) => m.WiredTypingIndicator),
    ),
  ),
  "wired/reasoning-effort": guardLazy(
    dynamic(() =>
      import("./reasoning-effort").then((m) => m.WiredReasoningEffort),
    ),
  ),
  "wired/guardrail-notice": guardLazy(
    dynamic(() =>
      import("./guardrail-notice").then((m) => m.WiredGuardrailNotice),
    ),
  ),
  "wired/message-branches": guardLazy(
    dynamic(() =>
      import("./message-branches").then((m) => m.WiredMessageBranches),
    ),
  ),
  "wired/message-actions": guardLazy(
    dynamic(() =>
      import("./message-actions").then((m) => m.WiredMessageActions),
    ),
  ),
  "wired/error-state": guardLazy(
    dynamic(() => import("./error-state").then((m) => m.WiredErrorState)),
  ),
  "wired/message-queue": guardLazy(
    dynamic(() => import("./message-queue").then((m) => m.WiredMessageQueue)),
  ),
  "wired/feedback-dialog": guardLazy(
    dynamic(() =>
      import("./feedback-dialog").then((m) => m.WiredFeedbackDialog),
    ),
  ),
  "wired/stopped-run": guardLazy(
    dynamic(() => import("./stopped-run").then((m) => m.WiredStoppedRun)),
  ),
  "wired/day-separator": guardLazy(
    dynamic(() => import("./day-separator").then((m) => m.WiredDaySeparator)),
  ),
  "wired/speaker-identity": guardLazy(
    dynamic(() =>
      import("./speaker-identity").then((m) => m.WiredSpeakerIdentity),
    ),
  ),
  "wired/regenerate-menu": guardLazy(
    dynamic(() =>
      import("./regenerate-menu").then((m) => m.WiredRegenerateMenu),
    ),
  ),
  "wired/confidence-marker": guardLazy(
    dynamic(() =>
      import("./confidence-marker").then((m) => m.WiredConfidenceMarker),
    ),
  ),
  "wired/tool-call": guardLazy(
    dynamic(() => import("./tool-call").then((m) => m.WiredToolCall)),
  ),
  "wired/run-activity": guardLazy(
    dynamic(() => import("./run-activity").then((m) => m.WiredRunActivity)),
  ),
  "wired/tool-timeline": guardLazy(
    dynamic(() => import("./tool-timeline").then((m) => m.WiredToolTimeline)),
  ),
  "wired/code-diff": guardLazy(
    dynamic(() => import("./code-diff").then((m) => m.WiredCodeDiff)),
  ),
  "wired/reviewable-diff": guardLazy(
    dynamic(() =>
      import("./reviewable-diff").then((m) => m.WiredReviewableDiff),
    ),
  ),
  "wired/file-tree": guardLazy(
    dynamic(() => import("./file-tree").then((m) => m.WiredFileTree)),
  ),
  "wired/elicitation-form": guardLazy(
    dynamic(() =>
      import("./elicitation-form").then((m) => m.WiredElicitationForm),
    ),
  ),
  "wired/mcp-server-panel": guardLazy(
    dynamic(() =>
      import("./mcp-server-panel").then((m) => m.WiredMcpServerPanel),
    ),
  ),
  "wired/tool-error": guardLazy(
    dynamic(() => import("./tool-error").then((m) => m.WiredToolError)),
  ),
  "wired/permission-grant": guardLazy(
    dynamic(() =>
      import("./permission-grant").then((m) => m.WiredPermissionGrant),
    ),
  ),
  "wired/computer-use": guardLazy(
    dynamic(() => import("./computer-use").then((m) => m.WiredComputerUse)),
  ),
  "wired/code-runner": guardLazy(
    dynamic(() => import("./code-runner").then((m) => m.WiredCodeRunner)),
  ),
  "wired/web-search": guardLazy(
    dynamic(() => import("./web-search").then((m) => m.WiredWebSearch)),
  ),
  "wired/inline-citation": guardLazy(
    dynamic(() =>
      import("./inline-citation").then((m) => m.WiredInlineCitation),
    ),
  ),
  "wired/link-preview": guardLazy(
    dynamic(() => import("./link-preview").then((m) => m.WiredLinkPreview)),
  ),
  "wired/image-generation": guardLazy(
    dynamic(() =>
      import("./image-generation").then((m) => m.WiredImageGeneration),
    ),
  ),
  "wired/image-gallery": guardLazy(
    dynamic(() => import("./image-gallery").then((m) => m.WiredImageGallery)),
  ),
  "wired/retrieval-chunks": guardLazy(
    dynamic(() =>
      import("./retrieval-chunks").then((m) => m.WiredRetrievalChunks),
    ),
  ),
  "wired/document-reference": guardLazy(
    dynamic(() =>
      import("./document-reference").then((m) => m.WiredDocumentReference),
    ),
  ),
  "wired/memory-chips": guardLazy(
    dynamic(() => import("./memory-chips").then((m) => m.WiredMemoryChips)),
  ),
  "wired/research-report": guardLazy(
    dynamic(() =>
      import("./research-report").then((m) => m.WiredResearchReport),
    ),
  ),
  "wired/map-answer": guardLazy(
    dynamic(() => import("./map-answer").then((m) => m.WiredMapAnswer)),
  ),
  "wired/geo-map": guardLazy(
    dynamic(() => import("./geo-map").then((m) => m.WiredGeoMap)),
  ),
  "wired/data-table": guardLazy(
    dynamic(() => import("./data-table").then((m) => m.WiredDataTable)),
  ),
  "wired/number-ticker": guardLazy(
    dynamic(() => import("./number-ticker").then((m) => m.WiredNumberTicker)),
  ),
  "wired/chart": guardLazy(
    dynamic(() => import("./chart").then((m) => m.WiredChart)),
  ),
  "wired/media-player": guardLazy(
    dynamic(() => import("./media-player").then((m) => m.WiredMediaPlayer)),
  ),
  "wired/web-preview": guardLazy(
    dynamic(() => import("./web-preview").then((m) => m.WiredWebPreview)),
  ),
  "wired/diagram": guardLazy(
    dynamic(() => import("./diagram").then((m) => m.WiredDiagram)),
  ),
  "wired/flow-graph": guardLazy(
    dynamic(() => import("./flow-graph").then((m) => m.WiredFlowGraph)),
  ),
  "wired/activity-graph": guardLazy(
    dynamic(() => import("./activity-graph").then((m) => m.WiredActivityGraph)),
  ),
  "wired/math-block": guardLazy(
    dynamic(() => import("./math-block").then((m) => m.WiredMathBlock)),
  ),
  "wired/spec-sheet": guardLazy(
    dynamic(() => import("./spec-sheet").then((m) => m.WiredSpecSheet)),
  ),
  "wired/comparison-card": guardLazy(
    dynamic(() =>
      import("./comparison-card").then((m) => m.WiredComparisonCard),
    ),
  ),
  "wired/timeline": guardLazy(
    dynamic(() => import("./timeline").then((m) => m.WiredTimeline)),
  ),
  "wired/job-progress": guardLazy(
    dynamic(() => import("./job-progress").then((m) => m.WiredJobProgress)),
  ),
  "wired/score-breakdown": guardLazy(
    dynamic(() =>
      import("./score-breakdown").then((m) => m.WiredScoreBreakdown),
    ),
  ),
  "wired/agent-plan": guardLazy(
    dynamic(() => import("./agent-plan").then((m) => m.WiredAgentPlan)),
  ),
  "wired/subagent-list": guardLazy(
    dynamic(() => import("./subagent-list").then((m) => m.WiredSubagentList)),
  ),
  "wired/task-card": guardLazy(
    dynamic(() => import("./task-card").then((m) => m.WiredTaskCard)),
  ),
  "wired/agent-status": guardLazy(
    dynamic(() => import("./agent-status").then((m) => m.WiredAgentStatus)),
  ),
  "wired/approval-card": guardLazy(
    dynamic(() => import("./approval-card").then((m) => m.WiredApprovalCard)),
  ),
  "wired/option-list": guardLazy(
    dynamic(() => import("./option-list").then((m) => m.WiredOptionList)),
  ),
  "wired/question-flow": guardLazy(
    dynamic(() => import("./question-flow").then((m) => m.WiredQuestionFlow)),
  ),
  "wired/recommendation-card": guardLazy(
    dynamic(() =>
      import("./recommendation-card").then((m) => m.WiredRecommendationCard),
    ),
  ),
  "wired/artifact-card": guardLazy(
    dynamic(() => import("./artifact-card").then((m) => m.WiredArtifactCard)),
  ),
  "wired/todo-list": guardLazy(
    dynamic(() => import("./todo-list").then((m) => m.WiredTodoList)),
  ),
  "wired/agent-card": guardLazy(
    dynamic(() => import("./agent-card").then((m) => m.WiredAgentCard)),
  ),
  "wired/agent-handoff": guardLazy(
    dynamic(() => import("./agent-handoff").then((m) => m.WiredAgentHandoff)),
  ),
  "wired/background-inbox": guardLazy(
    dynamic(() =>
      import("./background-inbox").then((m) => m.WiredBackgroundInbox),
    ),
  ),
  "wired/checkpoint-history": guardLazy(
    dynamic(() =>
      import("./checkpoint-history").then((m) => m.WiredCheckpointHistory),
    ),
  ),
  "wired/schedule-card": guardLazy(
    dynamic(() => import("./schedule-card").then((m) => m.WiredScheduleCard)),
  ),
  "wired/trace-waterfall": guardLazy(
    dynamic(() =>
      import("./trace-waterfall").then((m) => m.WiredTraceWaterfall),
    ),
  ),
  "wired/cost-meter": guardLazy(
    dynamic(() => import("./cost-meter").then((m) => m.WiredCostMeter)),
  ),
  "wired/quota-banner": guardLazy(
    dynamic(() => import("./quota-banner").then((m) => m.WiredQuotaBanner)),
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
  "wired/voice-conversation": guardLazy(
    dynamic(() =>
      import("./voice-conversation").then((m) => m.WiredVoiceConversation),
    ),
  ),
  "wired/read-aloud": guardLazy(
    dynamic(() => import("./read-aloud").then((m) => m.WiredReadAloud)),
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
