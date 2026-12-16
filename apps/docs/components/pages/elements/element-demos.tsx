"use client";

import dynamic from "@/lib/dynamic";
import type { ComponentType } from "react";
import { guardLazy } from "@/lib/lazy-component";
import { GENERATIVE_ELEMENTS } from "@/lib/generative-elements";

/**
 * Every element demo, keyed by slug, and each variant by `slug/variant-key`.
 * Each entry is its own `dynamic` import (lib/dynamic), so a page bundles only
 * the demos it renders and still server-renders them, guarded so a demo whose
 * chunk fails to load renders nothing wherever it is used. A server-side map
 * would not split: every client module a page can reach lands in that page's
 * chunks.
 * `element-demos.test.tsx` fails on a missing or stray key.
 */
const HANDWRITTEN_DEMOS: Record<string, ComponentType> = {
  "loading-state": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/loading-state").then(
        (m) => m.GenerationLoaderDemo,
      ),
    ),
  ),
  "loading-state/dots": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/loading-state").then(
        (m) => m.GenerationLoaderDemo,
      ),
    ),
  ),
  "loading-state/squares": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/loading-state").then(
        (m) => m.GenerationLoaderSquaresDemo,
      ),
    ),
  ),
  "loading-state/rounded": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/loading-state").then(
        (m) => m.GenerationLoaderRoundedDemo,
      ),
    ),
  ),
  "thinking-indicator": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/thinking-indicator").then(
        (m) => m.ThinkingIndicatorDemo,
      ),
    ),
  ),
  "streaming-text": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/streaming-text").then(
        (m) => m.StreamingTextDemo,
      ),
    ),
  ),
  "typing-indicator": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/typing-indicator").then(
        (m) => m.TypingIndicatorDemo,
      ),
    ),
  ),
  "typing-indicator/bubble": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/typing-indicator").then(
        (m) => m.TypingIndicatorDemo,
      ),
    ),
  ),
  "typing-indicator/bare": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/typing-indicator").then(
        (m) => m.TypingIndicatorBareDemo,
      ),
    ),
  ),
  "reasoning-effort": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/reasoning-effort").then(
        (m) => m.ReasoningEffortDemo,
      ),
    ),
  ),
  "guardrail-notice": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/guardrail-notice").then(
        (m) => m.GuardrailNoticeDemo,
      ),
    ),
  ),
  "message-pair": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-pair").then(
        (m) => m.MessagePairDemo,
      ),
    ),
  ),
  "message-pair/bubble": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-pair").then(
        (m) => m.MessagePairDemo,
      ),
    ),
  ),
  "message-pair/flat": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-pair").then(
        (m) => m.MessagePairFlatDemo,
      ),
    ),
  ),
  "message-branches": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-branches").then(
        (m) => m.MessageBranchesDemo,
      ),
    ),
  ),
  "message-actions": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-actions").then(
        (m) => m.MessageActionsDemo,
      ),
    ),
  ),
  "error-state": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/error-state").then(
        (m) => m.ErrorStateDemo,
      ),
    ),
  ),
  "message-queue": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/message-queue").then(
        (m) => m.MessageQueueDemo,
      ),
    ),
  ),
  "edit-message": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/edit-message").then(
        (m) => m.EditMessageDemo,
      ),
    ),
  ),
  "feedback-dialog": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/feedback-dialog").then(
        (m) => m.FeedbackDialogDemo,
      ),
    ),
  ),
  "stopped-run": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/stopped-run").then(
        (m) => m.StoppedRunDemo,
      ),
    ),
  ),
  "day-separator": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/day-separator").then(
        (m) => m.DaySeparatorDemo,
      ),
    ),
  ),
  "speaker-identity": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/speaker-identity").then(
        (m) => m.SpeakerIdentityDemo,
      ),
    ),
  ),
  "regenerate-menu": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/regenerate-menu").then(
        (m) => m.RegenerateMenuDemo,
      ),
    ),
  ),
  "confidence-marker": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/confidence-marker").then(
        (m) => m.ConfidenceMarkerDemo,
      ),
    ),
  ),
  "tool-call": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/tool-call").then(
        (m) => m.ToolCallDemo,
      ),
    ),
  ),
  "run-activity": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/run-activity").then(
        (m) => m.RunActivityDemo,
      ),
    ),
  ),
  "tool-timeline": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/tool-timeline").then(
        (m) => m.ToolTimelineDemo,
      ),
    ),
  ),
  "terminal-block": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/terminal-block").then(
        (m) => m.TerminalBlockDemo,
      ),
    ),
  ),
  "terminal-block/paper": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/terminal-block").then(
        (m) => m.TerminalBlockDemo,
      ),
    ),
  ),
  "terminal-block/ink": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/terminal-block").then(
        (m) => m.TerminalBlockInkDemo,
      ),
    ),
  ),
  "terminal-block/failed": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/terminal-block").then(
        (m) => m.TerminalBlockFailedDemo,
      ),
    ),
  ),
  "code-diff": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/code-diff").then(
        (m) => m.CodeDiffDemo,
      ),
    ),
  ),
  "reviewable-diff": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/reviewable-diff").then(
        (m) => m.ReviewableDiffDemo,
      ),
    ),
  ),
  "file-tree": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/file-tree").then(
        (m) => m.FileTreeDemo,
      ),
    ),
  ),
  "elicitation-form": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/elicitation-form").then(
        (m) => m.ElicitationFormDemo,
      ),
    ),
  ),
  "mcp-server-panel": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/mcp-server-panel").then(
        (m) => m.McpServerPanelDemo,
      ),
    ),
  ),
  "tool-error": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/tool-error").then(
        (m) => m.ToolErrorDemo,
      ),
    ),
  ),
  "permission-grant": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/permission-grant").then(
        (m) => m.PermissionGrantDemo,
      ),
    ),
  ),
  "computer-use": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/computer-use").then(
        (m) => m.ComputerUseDemo,
      ),
    ),
  ),
  "code-runner": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/code-runner").then(
        (m) => m.CodeRunnerDemo,
      ),
    ),
  ),
  "web-search": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/web-search").then(
        (m) => m.WebSearchDemo,
      ),
    ),
  ),
  "inline-citation": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/inline-citation").then(
        (m) => m.InlineCitationDemo,
      ),
    ),
  ),
  "link-preview": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/link-preview").then(
        (m) => m.LinkPreviewDemo,
      ),
    ),
  ),
  "link-preview/card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/link-preview").then(
        (m) => m.LinkPreviewDemo,
      ),
    ),
  ),
  "link-preview/compact": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/link-preview").then(
        (m) => m.LinkPreviewCompactDemo,
      ),
    ),
  ),
  "image-generation": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/image-generation").then(
        (m) => m.ImageGenerationDemo,
      ),
    ),
  ),
  "image-gallery": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/image-gallery").then(
        (m) => m.ImageGalleryDemo,
      ),
    ),
  ),
  "retrieval-chunks": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/retrieval-chunks").then(
        (m) => m.RetrievalChunksDemo,
      ),
    ),
  ),
  "document-reference": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/document-reference").then(
        (m) => m.DocumentReferenceDemo,
      ),
    ),
  ),
  "memory-chips": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/memory-chips").then(
        (m) => m.MemoryChipsDemo,
      ),
    ),
  ),
  "research-report": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/research-report").then(
        (m) => m.ResearchReportDemo,
      ),
    ),
  ),
  "map-answer": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/map-answer").then(
        (m) => m.MapAnswerDemo,
      ),
    ),
  ),
  "geo-map": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/geo-map").then((m) => m.GeoMapDemo),
    ),
  ),
  "data-table": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/data-table").then(
        (m) => m.DataTableDemo,
      ),
    ),
  ),
  "number-ticker": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/number-ticker").then(
        (m) => m.NumberTickerDemo,
      ),
    ),
  ),
  chart: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/chart").then((m) => m.ChartDemo),
    ),
  ),
  "chart/area": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/chart").then((m) => m.ChartDemo),
    ),
  ),
  "chart/line": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/chart").then((m) => m.ChartLineDemo),
    ),
  ),
  "chart/bars": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/chart").then((m) => m.ChartBarsDemo),
    ),
  ),
  "media-player": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/media-player").then(
        (m) => m.AudioPlayerDemo,
      ),
    ),
  ),
  "media-player/audio": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/media-player").then(
        (m) => m.AudioPlayerDemo,
      ),
    ),
  ),
  "media-player/video": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/media-player").then(
        (m) => m.VideoPlayerDemo,
      ),
    ),
  ),
  "web-preview": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/web-preview").then(
        (m) => m.WebPreviewDemo,
      ),
    ),
  ),
  diagram: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/diagram").then((m) => m.DiagramDemo),
    ),
  ),
  "flow-graph": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/flow-graph").then(
        (m) => m.FlowGraphDemo,
      ),
    ),
  ),
  "activity-graph": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/activity-graph").then(
        (m) => m.ActivityGraphDemo,
      ),
    ),
  ),
  "math-block": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/math-block").then(
        (m) => m.MathBlockDemo,
      ),
    ),
  ),
  "spec-sheet": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/spec-sheet").then(
        (m) => m.SpecSheetDemo,
      ),
    ),
  ),
  "comparison-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/comparison-card").then(
        (m) => m.ComparisonCardDemo,
      ),
    ),
  ),
  timeline: guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/timeline").then((m) => m.TimelineDemo),
    ),
  ),
  "job-progress": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/job-progress").then(
        (m) => m.JobProgressDemo,
      ),
    ),
  ),
  "score-breakdown": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/score-breakdown").then(
        (m) => m.ScoreBreakdownDemo,
      ),
    ),
  ),
  "agent-plan": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/agent-plan").then(
        (m) => m.AgentPlanDemo,
      ),
    ),
  ),
  "subagent-list": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/subagent-list").then(
        (m) => m.SubagentListDemo,
      ),
    ),
  ),
  "task-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/task-card").then(
        (m) => m.TaskCardDemo,
      ),
    ),
  ),
  "agent-status": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/agent-status").then(
        (m) => m.AgentStatusDemo,
      ),
    ),
  ),
  "approval-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/approval-card").then(
        (m) => m.ApprovalCardDemo,
      ),
    ),
  ),
  "approval-card/command": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/approval-card").then(
        (m) => m.ApprovalCardDemo,
      ),
    ),
  ),
  "approval-card/destructive": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/approval-card").then(
        (m) => m.ApprovalCardDestructiveDemo,
      ),
    ),
  ),
  "option-list": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/option-list").then(
        (m) => m.OptionListDemo,
      ),
    ),
  ),
  "option-list/single": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/option-list").then(
        (m) => m.OptionListDemo,
      ),
    ),
  ),
  "option-list/multiple": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/option-list").then(
        (m) => m.OptionListMultipleDemo,
      ),
    ),
  ),
  "question-flow": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/question-flow").then(
        (m) => m.QuestionFlowDemo,
      ),
    ),
  ),
  "recommendation-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/recommendation-card").then(
        (m) => m.RecommendationCardDemo,
      ),
    ),
  ),
  "artifact-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/artifact-card").then(
        (m) => m.ArtifactCardDemo,
      ),
    ),
  ),
  "todo-list": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/todo-list").then(
        (m) => m.TodoListDemo,
      ),
    ),
  ),
  "agent-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/agent-card").then(
        (m) => m.AgentCardDemo,
      ),
    ),
  ),
  "agent-handoff": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/agent-handoff").then(
        (m) => m.AgentHandoffDemo,
      ),
    ),
  ),
  "background-inbox": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/background-inbox").then(
        (m) => m.BackgroundInboxDemo,
      ),
    ),
  ),
  "checkpoint-history": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/checkpoint-history").then(
        (m) => m.CheckpointHistoryDemo,
      ),
    ),
  ),
  "schedule-card": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/schedule-card").then(
        (m) => m.ScheduleCardDemo,
      ),
    ),
  ),
  "trace-waterfall": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/trace-waterfall").then(
        (m) => m.TraceWaterfallDemo,
      ),
    ),
  ),
  "cost-meter": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/cost-meter").then(
        (m) => m.CostMeterDemo,
      ),
    ),
  ),
  "quota-banner": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/quota-banner").then(
        (m) => m.QuotaBannerDemo,
      ),
    ),
  ),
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
  "voice-conversation": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/voice-conversation").then(
        (m) => m.VoiceConversationDemo,
      ),
    ),
  ),
  "read-aloud": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/read-aloud").then(
        (m) => m.ReadAloudDemo,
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

export const ELEMENT_DEMOS: Record<string, ComponentType> = {
  ...HANDWRITTEN_DEMOS,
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
