"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** Each wired demo by its key under /view, loaded on its own as the demos are. */
export const WIRED_DEMO_COMPONENTS: Record<string, ComponentType> = {
  "wired/loading-state": dynamic(() =>
    import("./loading-state").then((m) => m.WiredLoadingState),
  ),
  "wired/terminal-block": dynamic(() =>
    import("./terminal-block").then((m) => m.WiredTerminalBlock),
  ),
  "wired/thinking-indicator": dynamic(() =>
    import("./thinking-indicator").then((m) => m.WiredThinkingIndicator),
  ),
  "wired/streaming-text": dynamic(() =>
    import("./streaming-text").then((m) => m.WiredStreamingText),
  ),
  "wired/typing-indicator": dynamic(() =>
    import("./typing-indicator").then((m) => m.WiredTypingIndicator),
  ),
  "wired/reasoning-effort": dynamic(() =>
    import("./reasoning-effort").then((m) => m.WiredReasoningEffort),
  ),
  "wired/guardrail-notice": dynamic(() =>
    import("./guardrail-notice").then((m) => m.WiredGuardrailNotice),
  ),
  "wired/message-branches": dynamic(() =>
    import("./message-branches").then((m) => m.WiredMessageBranches),
  ),
  "wired/message-actions": dynamic(() =>
    import("./message-actions").then((m) => m.WiredMessageActions),
  ),
  "wired/error-state": dynamic(() =>
    import("./error-state").then((m) => m.WiredErrorState),
  ),
  "wired/message-queue": dynamic(() =>
    import("./message-queue").then((m) => m.WiredMessageQueue),
  ),
  "wired/feedback-dialog": dynamic(() =>
    import("./feedback-dialog").then((m) => m.WiredFeedbackDialog),
  ),
  "wired/stopped-run": dynamic(() =>
    import("./stopped-run").then((m) => m.WiredStoppedRun),
  ),
  "wired/day-separator": dynamic(() =>
    import("./day-separator").then((m) => m.WiredDaySeparator),
  ),
  "wired/speaker-identity": dynamic(() =>
    import("./speaker-identity").then((m) => m.WiredSpeakerIdentity),
  ),
  "wired/regenerate-menu": dynamic(() =>
    import("./regenerate-menu").then((m) => m.WiredRegenerateMenu),
  ),
  "wired/confidence-marker": dynamic(() =>
    import("./confidence-marker").then((m) => m.WiredConfidenceMarker),
  ),
  "wired/tool-call": dynamic(() =>
    import("./tool-call").then((m) => m.WiredToolCall),
  ),
  "wired/run-activity": dynamic(() =>
    import("./run-activity").then((m) => m.WiredRunActivity),
  ),
  "wired/tool-timeline": dynamic(() =>
    import("./tool-timeline").then((m) => m.WiredToolTimeline),
  ),
  "wired/code-diff": dynamic(() =>
    import("./code-diff").then((m) => m.WiredCodeDiff),
  ),
  "wired/reviewable-diff": dynamic(() =>
    import("./reviewable-diff").then((m) => m.WiredReviewableDiff),
  ),
  "wired/file-tree": dynamic(() =>
    import("./file-tree").then((m) => m.WiredFileTree),
  ),
  "wired/elicitation-form": dynamic(() =>
    import("./elicitation-form").then((m) => m.WiredElicitationForm),
  ),
  "wired/mcp-server-panel": dynamic(() =>
    import("./mcp-server-panel").then((m) => m.WiredMcpServerPanel),
  ),
  "wired/tool-error": dynamic(() =>
    import("./tool-error").then((m) => m.WiredToolError),
  ),
  "wired/permission-grant": dynamic(() =>
    import("./permission-grant").then((m) => m.WiredPermissionGrant),
  ),
  "wired/computer-use": dynamic(() =>
    import("./computer-use").then((m) => m.WiredComputerUse),
  ),
  "wired/code-runner": dynamic(() =>
    import("./code-runner").then((m) => m.WiredCodeRunner),
  ),
  "wired/web-search": dynamic(() =>
    import("./web-search").then((m) => m.WiredWebSearch),
  ),
  "wired/inline-citation": dynamic(() =>
    import("./inline-citation").then((m) => m.WiredInlineCitation),
  ),
  "wired/link-preview": dynamic(() =>
    import("./link-preview").then((m) => m.WiredLinkPreview),
  ),
  "wired/image-generation": dynamic(() =>
    import("./image-generation").then((m) => m.WiredImageGeneration),
  ),
  "wired/image-gallery": dynamic(() =>
    import("./image-gallery").then((m) => m.WiredImageGallery),
  ),
  "wired/retrieval-chunks": dynamic(() =>
    import("./retrieval-chunks").then((m) => m.WiredRetrievalChunks),
  ),
  "wired/document-reference": dynamic(() =>
    import("./document-reference").then((m) => m.WiredDocumentReference),
  ),
  "wired/memory-chips": dynamic(() =>
    import("./memory-chips").then((m) => m.WiredMemoryChips),
  ),
  "wired/research-report": dynamic(() =>
    import("./research-report").then((m) => m.WiredResearchReport),
  ),
  "wired/map-answer": dynamic(() =>
    import("./map-answer").then((m) => m.WiredMapAnswer),
  ),
  "wired/geo-map": dynamic(() =>
    import("./geo-map").then((m) => m.WiredGeoMap),
  ),
  "wired/data-table": dynamic(() =>
    import("./data-table").then((m) => m.WiredDataTable),
  ),
  "wired/number-ticker": dynamic(() =>
    import("./number-ticker").then((m) => m.WiredNumberTicker),
  ),
  "wired/chart": dynamic(() => import("./chart").then((m) => m.WiredChart)),
  "wired/media-player": dynamic(() =>
    import("./media-player").then((m) => m.WiredMediaPlayer),
  ),
  "wired/web-preview": dynamic(() =>
    import("./web-preview").then((m) => m.WiredWebPreview),
  ),
  "wired/diagram": dynamic(() =>
    import("./diagram").then((m) => m.WiredDiagram),
  ),
  "wired/flow-graph": dynamic(() =>
    import("./flow-graph").then((m) => m.WiredFlowGraph),
  ),
  "wired/activity-graph": dynamic(() =>
    import("./activity-graph").then((m) => m.WiredActivityGraph),
  ),
  "wired/math-block": dynamic(() =>
    import("./math-block").then((m) => m.WiredMathBlock),
  ),
  "wired/spec-sheet": dynamic(() =>
    import("./spec-sheet").then((m) => m.WiredSpecSheet),
  ),
  "wired/comparison-card": dynamic(() =>
    import("./comparison-card").then((m) => m.WiredComparisonCard),
  ),
  "wired/timeline": dynamic(() =>
    import("./timeline").then((m) => m.WiredTimeline),
  ),
  "wired/job-progress": dynamic(() =>
    import("./job-progress").then((m) => m.WiredJobProgress),
  ),
  "wired/score-breakdown": dynamic(() =>
    import("./score-breakdown").then((m) => m.WiredScoreBreakdown),
  ),
  "wired/agent-plan": dynamic(() =>
    import("./agent-plan").then((m) => m.WiredAgentPlan),
  ),
  "wired/subagent-list": dynamic(() =>
    import("./subagent-list").then((m) => m.WiredSubagentList),
  ),
  "wired/task-card": dynamic(() =>
    import("./task-card").then((m) => m.WiredTaskCard),
  ),
  "wired/agent-status": dynamic(() =>
    import("./agent-status").then((m) => m.WiredAgentStatus),
  ),
  "wired/approval-card": dynamic(() =>
    import("./approval-card").then((m) => m.WiredApprovalCard),
  ),
  "wired/option-list": dynamic(() =>
    import("./option-list").then((m) => m.WiredOptionList),
  ),
  "wired/question-flow": dynamic(() =>
    import("./question-flow").then((m) => m.WiredQuestionFlow),
  ),
  "wired/recommendation-card": dynamic(() =>
    import("./recommendation-card").then((m) => m.WiredRecommendationCard),
  ),
  "wired/artifact-card": dynamic(() =>
    import("./artifact-card").then((m) => m.WiredArtifactCard),
  ),
  "wired/todo-list": dynamic(() =>
    import("./todo-list").then((m) => m.WiredTodoList),
  ),
  "wired/agent-card": dynamic(() =>
    import("./agent-card").then((m) => m.WiredAgentCard),
  ),
  "wired/agent-handoff": dynamic(() =>
    import("./agent-handoff").then((m) => m.WiredAgentHandoff),
  ),
  "wired/background-inbox": dynamic(() =>
    import("./background-inbox").then((m) => m.WiredBackgroundInbox),
  ),
  "wired/checkpoint-history": dynamic(() =>
    import("./checkpoint-history").then((m) => m.WiredCheckpointHistory),
  ),
  "wired/schedule-card": dynamic(() =>
    import("./schedule-card").then((m) => m.WiredScheduleCard),
  ),
  "wired/trace-waterfall": dynamic(() =>
    import("./trace-waterfall").then((m) => m.WiredTraceWaterfall),
  ),
  "wired/cost-meter": dynamic(() =>
    import("./cost-meter").then((m) => m.WiredCostMeter),
  ),
  "wired/quota-banner": dynamic(() =>
    import("./quota-banner").then((m) => m.WiredQuotaBanner),
  ),
  "wired/composer": dynamic(() =>
    import("./composer").then((m) => m.WiredComposer),
  ),
  "wired/draft-restore": dynamic(() =>
    import("./draft-restore").then((m) => m.WiredDraftRestore),
  ),
  "wired/context-breakdown": dynamic(() =>
    import("./context-breakdown").then((m) => m.WiredContextBreakdown),
  ),
  "wired/prompt-library": dynamic(() =>
    import("./prompt-library").then((m) => m.WiredPromptLibrary),
  ),
  "wired/command-palette": dynamic(() =>
    import("./command-palette").then((m) => m.WiredCommandPalette),
  ),
  "wired/voice-conversation": dynamic(() =>
    import("./voice-conversation").then((m) => m.WiredVoiceConversation),
  ),
  "wired/read-aloud": dynamic(() =>
    import("./read-aloud").then((m) => m.WiredReadAloud),
  ),
  "wired/chat-panel": dynamic(() =>
    import("./chat-panel").then((m) => m.WiredChatPanel),
  ),
  "wired/empty-state": dynamic(() =>
    import("./empty-state").then((m) => m.WiredEmptyState),
  ),
  "wired/scroll-anchor": dynamic(() =>
    import("./scroll-anchor").then((m) => m.WiredScrollAnchor),
  ),
  "wired/canvas-split": dynamic(() =>
    import("./canvas-split").then((m) => m.WiredCanvasSplit),
  ),
  "wired/connection-state": dynamic(() =>
    import("./connection-state").then((m) => m.WiredConnectionState),
  ),
  "wired/shared-conversation": dynamic(() =>
    import("./shared-conversation").then((m) => m.WiredSharedConversation),
  ),
  "wired/conversation-search": dynamic(() =>
    import("./conversation-search").then((m) => m.WiredConversationSearch),
  ),
  "wired/thread-search": dynamic(() =>
    import("./thread-search").then((m) => m.WiredThreadSearch),
  ),
  "wired/launcher-bubble": dynamic(() =>
    import("./launcher-bubble").then((m) => m.WiredLauncherBubble),
  ),
  "wired/settings-panel": dynamic(() =>
    import("./settings-panel").then((m) => m.WiredSettingsPanel),
  ),
  "wired/onboarding": dynamic(() =>
    import("./onboarding").then((m) => m.WiredOnboarding),
  ),
  "wired/mobile-composer": dynamic(() =>
    import("./mobile-composer").then((m) => m.WiredMobileComposer),
  ),
  "wired/reasoning": dynamic(() =>
    import("./reasoning").then((m) => m.WiredReasoning),
  ),
  "wired/context-display": dynamic(() =>
    import("./context-display").then((m) => m.WiredContextDisplay),
  ),
  "wired/tool-fallback": dynamic(() =>
    import("./tool-fallback").then((m) => m.WiredToolFallback),
  ),
  "wired/tool-group": dynamic(() =>
    import("./tool-group").then((m) => m.WiredToolGroup),
  ),
  "wired/quote": dynamic(() => import("./quote").then((m) => m.WiredQuote)),
  "wired/sources": dynamic(() =>
    import("./sources").then((m) => m.WiredSources),
  ),
  "wired/image": dynamic(() => import("./image").then((m) => m.WiredImage)),
  "wired/file": dynamic(() => import("./file").then((m) => m.WiredFile)),
  "wired/model-selector": dynamic(() =>
    import("./model-selector").then((m) => m.WiredModelSelector),
  ),
  "wired/directive-text": dynamic(() =>
    import("./directive-text").then((m) => m.WiredDirectiveText),
  ),
  "wired/syntax-highlighter": dynamic(() =>
    import("./syntax-highlighter").then((m) => m.WiredSyntaxHighlighter),
  ),
  "wired/shiki-highlighter": dynamic(() =>
    import("./shiki-highlighter").then((m) => m.WiredShikiHighlighter),
  ),
  "wired/mermaid-diagram": dynamic(() =>
    import("./mermaid-diagram").then((m) => m.WiredMermaidDiagram),
  ),
  "wired/generative-ui": dynamic(() =>
    import("./generative-ui").then((m) => m.WiredGenerativeUi),
  ),
  "wired/tooltip-icon-button": dynamic(() =>
    import("./tooltip-icon-button").then((m) => m.WiredTooltipIconButton),
  ),
  "wired/logos": dynamic(() => import("./logos").then((m) => m.WiredLogos)),
  "wired/heat-graph": dynamic(() =>
    import("./heat-graph").then((m) => m.WiredHeatGraph),
  ),
};
