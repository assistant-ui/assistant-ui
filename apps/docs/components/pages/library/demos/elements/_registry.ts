import type { ComponentType, FunctionComponent } from "react";

/** What every look and state function takes: the look to draw it in. */
export type DemoProps = { variant?: string | undefined };

type Exported<M> = {
  [K in keyof M]: M[K] extends ComponentType<never> ? K : never;
}[keyof M] &
  string;

type Entry<M, W> = {
  slug: string;
  /** The element's demo file in this folder. */
  load: () => Promise<M>;
  /** The element's looks, the first being the one it opens in; each draws `demo` with `variant` set to its key. One look keyed `default` means the element has no looks to switch between. */
  looks: readonly [Look<M>, ...Look<M>[]];
  /** What can go wrong or look different, each drawn in the look on show. */
  states?: readonly State<M>[];
  /** The element at work in a small thread, from `../wired`; `item` names the registry item it wires when that is not `elements-<slug>`. */
  wired?: { load: () => Promise<W>; demo: Exported<W>; item?: string };
};

type Look<M> = { key: string; label: string; demo: Exported<M> };

type State<M> = {
  /** URL value for `?state=`; kebab-case, unique per element. */
  key: string;
  /** Switcher label: one or two words, sentence case. */
  label: string;
  /** One plain sentence on what the state shows, for the caption. */
  note: string;
  demo: Exported<M>;
  /** The look keys the state can be drawn in. Omitted when it applies to every look. */
  only?: readonly string[];
};

type Named<T> = Omit<T, "demo"> & { demo: string };

export type ElementDemos = {
  slug: string;
  looks: readonly [Named<Look<never>>, ...Named<Look<never>>[]];
  states: readonly Named<State<never>>[];
  /** Loads the function `name` from the element's demo file. */
  demo: (name: string) => Promise<FunctionComponent<DemoProps>>;
  wired?: () => Promise<ComponentType>;
  /** The registry item the wired demo shows. */
  wiredItem?: string;
};

function element<M, W = never>(entry: Entry<M, W>): ElementDemos {
  const { load, wired } = entry;
  const pick = (module: unknown, name: string) =>
    (module as Record<string, FunctionComponent<DemoProps>>)[name]!;
  return {
    slug: entry.slug,
    looks: entry.looks,
    states: entry.states ?? [],
    demo: (name) => load().then((m) => pick(m, name)),
    ...(wired
      ? {
          wired: () => wired.load().then((m) => pick(m, wired.demo)),
          wiredItem: wired.item ?? `elements-${entry.slug}`,
        }
      : {}),
  };
}

/**
 * Every element's demos: its looks, its states with the words shown under
 * them, and its wired thread. The /elements pages and the Library both read
 * this; `_registry.test.ts` fails on an entry whose file or functions are missing.
 */
export const ELEMENT_DEMO_ENTRIES: readonly ElementDemos[] = [
  element({
    slug: "loading-state",
    load: () => import("./loading-state"),
    looks: [
      { key: "dots", label: "Dots", demo: "LoadingState" },
      { key: "squares", label: "Squares", demo: "LoadingState" },
      { key: "rounded", label: "Rounded", demo: "LoadingState" },
    ],
    states: [
      {
        key: "long-content",
        label: "Long label",
        note: "A label that names a slow job stays centered under the grid.",
        demo: "LoadingStateLongLabel",
      },
    ],
    wired: {
      load: () => import("../wired/loading-state"),
      demo: "WiredLoadingState",
    },
  }),
  element({
    slug: "thinking-indicator",
    load: () => import("./thinking-indicator"),
    looks: [
      { key: "default", label: "Default", demo: "ThinkingIndicatorLive" },
    ],
    states: [
      {
        key: "elapsed",
        label: "With timer",
        note: "The status line carries how long the agent has been working.",
        demo: "ThinkingIndicatorElapsed",
      },
      {
        key: "long-content",
        label: "Long label",
        note: "A label wider than the line truncates and keeps the timer visible.",
        demo: "ThinkingIndicatorLongLabel",
      },
    ],
    wired: {
      load: () => import("../wired/thinking-indicator"),
      demo: "WiredThinkingIndicator",
    },
  }),
  element({
    slug: "streaming-text",
    load: () => import("./streaming-text"),
    looks: [{ key: "default", label: "Default", demo: "StreamingTextLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "Halfway through the reply, with the newest words still in blue.",
        demo: "StreamingTextStreaming",
      },
      {
        key: "success",
        label: "Complete",
        note: "The stream ended, so every word has settled and the caret is gone.",
        demo: "StreamingTextComplete",
      },
    ],
    wired: {
      load: () => import("../wired/streaming-text"),
      demo: "WiredStreamingText",
    },
  }),
  element({
    slug: "typing-indicator",
    load: () => import("./typing-indicator"),
    looks: [
      { key: "bubble", label: "Bubble", demo: "TypingIndicatorLive" },
      { key: "bare", label: "Bare", demo: "TypingIndicatorLive" },
    ],
    wired: {
      load: () => import("../wired/typing-indicator"),
      demo: "WiredTypingIndicator",
    },
  }),
  element({
    slug: "reasoning-effort",
    load: () => import("./reasoning-effort"),
    looks: [{ key: "default", label: "Default", demo: "ReasoningEffortLive" }],
    states: [
      {
        key: "not-started",
        label: "Not started",
        note: "A level is picked but the run has not spent any of its budget.",
        demo: "ReasoningEffortNotStarted",
      },
      {
        key: "exhausted",
        label: "Budget spent",
        note: "The run used its whole thinking budget on the low setting.",
        demo: "ReasoningEffortExhausted",
      },
      {
        key: "disabled",
        label: "Read only",
        note: "Without a select handler the levels show the setting but cannot change it.",
        demo: "ReasoningEffortReadOnly",
      },
    ],
    wired: {
      load: () => import("../wired/reasoning-effort"),
      demo: "WiredReasoningEffort",
    },
  }),
  element({
    slug: "guardrail-notice",
    load: () => import("./guardrail-notice"),
    looks: [
      { key: "default", label: "Default", demo: "GuardrailNoticeDefault" },
    ],
    states: [
      {
        key: "empty",
        label: "No alternative",
        note: "A refusal with nothing nearby to offer drops the suggestion list.",
        demo: "GuardrailNoticeNoAlternative",
      },
      {
        key: "long-content",
        label: "Long notice",
        note: "A long title truncates and several suggestions stack under it.",
        demo: "GuardrailNoticeLong",
      },
    ],
    wired: {
      load: () => import("../wired/guardrail-notice"),
      demo: "WiredGuardrailNotice",
    },
  }),
  element({
    slug: "message-pair",
    load: () => import("./message-pair"),
    looks: [
      { key: "bubble", label: "Bubble", demo: "MessagePairLive" },
      { key: "flat", label: "Flat", demo: "MessagePairLive" },
    ],
    states: [
      {
        key: "pending",
        label: "Waiting",
        note: "The question is sent and the reply has no words yet.",
        demo: "MessagePairWaiting",
      },
      {
        key: "streaming",
        label: "Streaming",
        note: "The reply is partway in, with the newest words still in blue.",
        demo: "MessagePairStreaming",
      },
      {
        key: "success",
        label: "Complete",
        note: "The reply finished, and its actions show on hover or focus.",
        demo: "MessagePairComplete",
      },
      {
        key: "long-content",
        label: "Long question",
        note: "A multi-sentence question wraps inside the bubble at 85% width.",
        demo: "MessagePairLongQuestion",
      },
    ],
  }),
  element({
    slug: "message-branches",
    load: () => import("./message-branches"),
    looks: [{ key: "default", label: "Default", demo: "MessageBranchesLive" }],
    states: [
      {
        key: "last-branch",
        label: "Last branch",
        note: "The newest of three versions is showing, so next is disabled.",
        demo: "MessageBranchesLast",
      },
      {
        key: "single",
        label: "One version",
        note: "With one version the picker is hidden and only the message shows.",
        demo: "MessageBranchesSingle",
      },
    ],
    wired: {
      load: () => import("../wired/message-branches"),
      demo: "WiredMessageBranches",
    },
  }),
  element({
    slug: "message-actions",
    load: () => import("./message-actions"),
    looks: [{ key: "default", label: "Default", demo: "MessageActionsLive" }],
    states: [
      {
        key: "copied",
        label: "Copied",
        note: "The copy button swaps to a check right after a copy.",
        demo: "MessageActionsCopied",
      },
      {
        key: "helpful",
        label: "Helpful",
        note: "The user marked the response helpful.",
        demo: "MessageActionsHelpful",
      },
      {
        key: "unhelpful",
        label: "Unhelpful",
        note: "The user marked the response unhelpful.",
        demo: "MessageActionsUnhelpful",
      },
      {
        key: "regenerating",
        label: "Regenerating",
        note: "A new response is on its way, so the regenerate icon spins.",
        demo: "MessageActionsRegenerating",
      },
    ],
    wired: {
      load: () => import("../wired/message-actions"),
      demo: "WiredMessageActions",
    },
  }),
  element({
    slug: "error-state",
    load: () => import("./error-state"),
    looks: [{ key: "default", label: "Default", demo: "ErrorStateLive" }],
    states: [
      {
        key: "retrying",
        label: "Retrying",
        note: "The user pressed retry and the request is running again.",
        demo: "ErrorStateRetrying",
      },
      {
        key: "network",
        label: "Network error",
        note: "The connection dropped before the first token arrived.",
        demo: "ErrorStateNetwork",
      },
      {
        key: "long-content",
        label: "Long detail",
        note: "A long provider message wraps under the title and keeps retry on the right.",
        demo: "ErrorStateLongDetail",
      },
    ],
    wired: {
      load: () => import("../wired/error-state"),
      demo: "WiredErrorState",
    },
  }),
  element({
    slug: "message-queue",
    load: () => import("./message-queue"),
    looks: [{ key: "default", label: "Default", demo: "MessageQueueLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "A run is in flight and the user has not typed anything else yet.",
        demo: "MessageQueueEmpty",
      },
      {
        key: "no-cancel",
        label: "Read only",
        note: "Without a cancel handler the queued turns cannot be removed.",
        demo: "MessageQueueReadOnly",
      },
      {
        key: "long-content",
        label: "Long queue",
        note: "Long turns truncate to one line and the list keeps growing downward.",
        demo: "MessageQueueLong",
      },
    ],
    wired: {
      load: () => import("../wired/message-queue"),
      demo: "WiredMessageQueue",
    },
  }),
  element({
    slug: "edit-message",
    load: () => import("./edit-message"),
    looks: [{ key: "default", label: "Default", demo: "EditMessageLive" }],
    states: [
      {
        key: "idle",
        label: "Sent",
        note: "The sent message before the user opens it for editing.",
        demo: "EditMessageSent",
      },
      {
        key: "no-loss",
        label: "No replies",
        note: "Nothing has answered this message yet, so no notice shows.",
        demo: "EditMessageNoReplies",
      },
      {
        key: "one-reply",
        label: "One reply",
        note: "The notice uses the singular when only one reply stays on the old branch.",
        demo: "EditMessageOneReply",
      },
      {
        key: "long-content",
        label: "Long message",
        note: "A long message scrolls inside the two-row field.",
        demo: "EditMessageLong",
      },
    ],
  }),
  element({
    slug: "feedback-dialog",
    load: () => import("./feedback-dialog"),
    looks: [{ key: "default", label: "Default", demo: "FeedbackDialogLive" }],
    states: [
      {
        key: "filled",
        label: "Filled in",
        note: "Two reasons picked and a note typed, ready to send.",
        demo: "FeedbackDialogFilled",
      },
      {
        key: "success",
        label: "Sent",
        note: "The feedback went through and the form collapses to a thank-you line.",
        demo: "FeedbackDialogSent",
      },
      {
        key: "disabled",
        label: "Read only",
        note: "Without handlers the reasons cannot be toggled and there is no send button.",
        demo: "FeedbackDialogReadOnly",
      },
    ],
    wired: {
      load: () => import("../wired/feedback-dialog"),
      demo: "WiredFeedbackDialog",
    },
  }),
  element({
    slug: "stopped-run",
    load: () => import("./stopped-run"),
    looks: [{ key: "default", label: "Default", demo: "StoppedRunLive" }],
    states: [
      {
        key: "empty",
        label: "No output",
        note: "The user stopped the run before any text arrived.",
        demo: "StoppedRunNoOutput",
      },
      {
        key: "limit",
        label: "Token limit",
        note: "The model stopped itself at the output limit.",
        demo: "StoppedRunTokenLimit",
      },
      {
        key: "long-content",
        label: "Long partial",
        note: "A long partial output wraps above the controls.",
        demo: "StoppedRunLong",
      },
    ],
    wired: {
      load: () => import("../wired/stopped-run"),
      demo: "WiredStoppedRun",
    },
  }),
  element({
    slug: "day-separator",
    load: () => import("./day-separator"),
    looks: [{ key: "default", label: "Default", demo: "DaySeparatorDefault" }],
    states: [
      {
        key: "same-day",
        label: "One day",
        note: "A thread from a single day shows one separator at the top.",
        demo: "DaySeparatorOneDay",
      },
      {
        key: "long-content",
        label: "Many days",
        note: "A week-long thread with dated separators and a long unbroken URL that wraps.",
        demo: "DaySeparatorManyDays",
      },
    ],
    wired: {
      load: () => import("../wired/day-separator"),
      demo: "WiredDaySeparator",
    },
  }),
  element({
    slug: "speaker-identity",
    load: () => import("./speaker-identity"),
    looks: [
      { key: "default", label: "Default", demo: "SpeakerIdentityDefault" },
    ],
    states: [
      {
        key: "two-speakers",
        label: "Two speakers",
        note: "A plain user and agent exchange with no model detail.",
        demo: "SpeakerIdentityTwoSpeakers",
      },
      {
        key: "long-content",
        label: "Long turns",
        note: "Long names, details, and unbroken tool output wrap inside the column.",
        demo: "SpeakerIdentityLongTurns",
      },
    ],
    wired: {
      load: () => import("../wired/speaker-identity"),
      demo: "WiredSpeakerIdentity",
    },
  }),
  element({
    slug: "regenerate-menu",
    load: () => import("./regenerate-menu"),
    looks: [{ key: "default", label: "Default", demo: "RegenerateMenuLive" }],
    states: [
      {
        key: "closed",
        label: "Closed",
        note: "Only the regenerate button shows until the user opens the menu.",
        demo: "RegenerateMenuClosed",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without handlers the list shows the models but none can be picked.",
        demo: "RegenerateMenuReadOnly",
      },
      {
        key: "long-content",
        label: "Long labels",
        note: "Long model names truncate and keep their detail on the right.",
        demo: "RegenerateMenuLongLabels",
      },
    ],
    wired: {
      load: () => import("../wired/regenerate-menu"),
      demo: "WiredRegenerateMenu",
    },
  }),
  element({
    slug: "confidence-marker",
    load: () => import("./confidence-marker"),
    looks: [{ key: "default", label: "Default", demo: "ConfidenceMarkerLive" }],
    states: [
      {
        key: "grounded",
        label: "Sourced claim",
        note: "Hovering a sourced claim names the document it came from.",
        demo: "ConfidenceMarkerSourced",
      },
      {
        key: "inferred",
        label: "Inferred claim",
        note: "Hovering an inferred claim says what it was reasoned from.",
        demo: "ConfidenceMarkerInferred",
      },
      {
        key: "uncertain",
        label: "Guess",
        note: "Hovering an unverified claim says it was never checked.",
        demo: "ConfidenceMarkerGuess",
      },
      {
        key: "all-grounded",
        label: "All sourced",
        note: "An answer where every claim traces back to a source.",
        demo: "ConfidenceMarkerAllSourced",
      },
    ],
    wired: {
      load: () => import("../wired/confidence-marker"),
      demo: "WiredConfidenceMarker",
    },
  }),
  element({
    slug: "tool-call",
    load: () => import("./tool-call"),
    looks: [{ key: "default", label: "Default", demo: "ToolCallLive" }],
    states: [
      {
        key: "running",
        label: "Running",
        note: "The call is in flight and has no result yet.",
        demo: "ToolCallRunning",
      },
      {
        key: "expanded",
        label: "Expanded",
        note: "A finished call opened to show its request and result.",
        demo: "ToolCallExpanded",
      },
      {
        key: "failed",
        label: "Failed",
        note: "The tool threw or was denied, so the call settles with a cross.",
        demo: "ToolCallFailed",
      },
      {
        key: "long-content",
        label: "Long input",
        note: "A long query truncates in the header, while the request and result wrap inside the same width.",
        demo: "ToolCallLongInput",
      },
    ],
    wired: {
      load: () => import("../wired/tool-call"),
      demo: "WiredToolCall",
    },
  }),
  element({
    slug: "run-activity",
    load: () => import("./run-activity"),
    looks: [{ key: "default", label: "Default", demo: "RunActivityLive" }],
    states: [
      {
        key: "running",
        label: "Running",
        note: "The run is still working and the summary shows its latest step.",
        demo: "RunActivityRunning",
      },
      {
        key: "requires-action",
        label: "Needs input",
        note: "A tool call waits for approval outside the folded history.",
        demo: "RunActivityNeedsInput",
      },
      {
        key: "success",
        label: "Completed",
        note: "The run finished, so the history folds behind its duration and the answer stays visible.",
        demo: "RunActivityCompleted",
      },
      {
        key: "cancelled",
        label: "Stopped",
        note: "The user stopped the run before it reached an answer.",
        demo: "RunActivityStopped",
      },
      {
        key: "error",
        label: "Failed",
        note: "A tool call failed, so it stays visible beside the failed summary.",
        demo: "RunActivityFailed",
      },
      {
        key: "answer-only",
        label: "Answer only",
        note: "A run with no commentary or tools has nothing to expand, only its summary and answer.",
        demo: "RunActivityAnswerOnly",
      },
    ],
    wired: {
      load: () => import("../wired/run-activity"),
      demo: "WiredRunActivity",
    },
  }),
  element({
    slug: "tool-timeline",
    load: () => import("./tool-timeline"),
    looks: [{ key: "default", label: "Default", demo: "ToolTimelineLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "The session is still running and only the first two steps have arrived.",
        demo: "ToolTimelineStreaming",
      },
      {
        key: "collapsed",
        label: "Collapsed",
        note: "A finished session folded down to its summary line.",
        demo: "ToolTimelineCollapsed",
      },
      {
        key: "no-changes",
        label: "No changes",
        note: "A read-only session that touched no files, so there are no file stats.",
        demo: "ToolTimelineNoChanges",
      },
      {
        key: "long-content",
        label: "Long session",
        note: "Many steps with long paths and a wide set of file stats that wrap.",
        demo: "ToolTimelineLongSession",
      },
    ],
    wired: {
      load: () => import("../wired/tool-timeline"),
      demo: "WiredToolTimeline",
    },
  }),
  element({
    slug: "terminal-block",
    load: () => import("./terminal-block"),
    looks: [
      { key: "paper", label: "Paper", demo: "TerminalBlockStreaming" },
      { key: "ink", label: "Ink", demo: "TerminalBlockStreaming" },
    ],
    states: [
      {
        key: "running",
        label: "Running",
        note: "The command is still streaming and has printed two lines so far.",
        demo: "TerminalBlockRunning",
      },
      {
        key: "failed",
        label: "Failed",
        note: "The command exited non-zero, with its stderr in red under the output.",
        demo: "TerminalBlockFailed",
      },
      {
        key: "empty",
        label: "No output",
        note: "The command exited cleanly without printing anything.",
        demo: "TerminalBlockNoOutput",
      },
      {
        key: "collapsed",
        label: "Collapsed",
        note: "Long output is folded to its first lines, with a button to show the rest.",
        demo: "TerminalBlockCollapsed",
      },
      {
        key: "truncated",
        label: "Truncated",
        note: "The tool cut the output short, so the block says so at the end.",
        demo: "TerminalBlockTruncated",
      },
      {
        key: "long-content",
        label: "Long command",
        note: "A long command and long output lines wrap inside the block.",
        demo: "TerminalBlockLongCommand",
      },
    ],
    wired: {
      load: () => import("../wired/terminal-block"),
      demo: "WiredTerminalBlock",
    },
  }),
  element({
    slug: "code-diff",
    load: () => import("./code-diff"),
    looks: [{ key: "default", label: "Default", demo: "CodeDiffDefault" }],
    states: [
      {
        key: "new-file",
        label: "New file",
        note: "A file created from scratch, so every line is an addition.",
        demo: "CodeDiffNewFile",
      },
      {
        key: "deleted-file",
        label: "Deleted file",
        note: "A file removed entirely, so every line is a removal.",
        demo: "CodeDiffDeletedFile",
      },
      {
        key: "empty",
        label: "Empty",
        note: "A diff with no changed lines shows only the filename and zero counts.",
        demo: "CodeDiffEmpty",
      },
      {
        key: "long-content",
        label: "Long lines",
        note: "Lines wider than the card scroll sideways instead of wrapping.",
        demo: "CodeDiffLongLines",
      },
    ],
    wired: {
      load: () => import("../wired/code-diff"),
      demo: "WiredCodeDiff",
    },
  }),
  element({
    slug: "reviewable-diff",
    load: () => import("./reviewable-diff"),
    looks: [{ key: "default", label: "Default", demo: "ReviewableDiffLive" }],
    states: [
      {
        key: "partial",
        label: "In review",
        note: "One hunk kept, one discarded, and one still waiting, so Apply stays disabled.",
        demo: "ReviewableDiffInReview",
      },
      {
        key: "ready",
        label: "Ready",
        note: "Every hunk has a decision, so Apply is enabled for the kept ones.",
        demo: "ReviewableDiffReady",
      },
      {
        key: "all-discarded",
        label: "All discarded",
        note: "The user rejected every hunk, so Apply would change nothing.",
        demo: "ReviewableDiffAllDiscarded",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without handlers the hunks show their decisions and no buttons.",
        demo: "ReviewableDiffReadOnly",
      },
      {
        key: "long-content",
        label: "Long lines",
        note: "A long path and lines wider than the card scroll inside each hunk.",
        demo: "ReviewableDiffLongLines",
      },
    ],
    wired: {
      load: () => import("../wired/reviewable-diff"),
      demo: "WiredReviewableDiff",
    },
  }),
  element({
    slug: "file-tree",
    load: () => import("./file-tree"),
    looks: [{ key: "default", label: "Default", demo: "FileTreeLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "The run is still listing files, so only the first three rows are in.",
        demo: "FileTreeStreaming",
      },
      {
        key: "empty",
        label: "Empty",
        note: "The run touched nothing, so the header reads zero and the list is empty.",
        demo: "FileTreeEmpty",
      },
      {
        key: "deletions-only",
        label: "Deletions only",
        note: "A cleanup run where every file only lost lines.",
        demo: "FileTreeDeletionsOnly",
      },
      {
        key: "long-content",
        label: "Deep tree",
        note: "Deep nesting and long names truncate instead of pushing the stats off the row.",
        demo: "FileTreeDeepTree",
      },
    ],
    wired: {
      load: () => import("../wired/file-tree"),
      demo: "WiredFileTree",
    },
  }),
  element({
    slug: "elicitation-form",
    load: () => import("./elicitation-form"),
    looks: [{ key: "default", label: "Default", demo: "ElicitationFormLive" }],
    states: [
      {
        key: "missing-required",
        label: "Missing field",
        note: "A required field is empty, so Send stays disabled.",
        demo: "ElicitationFormMissingField",
      },
      {
        key: "accepted",
        label: "Sent",
        note: "The user sent the values and the fields are now read only.",
        demo: "ElicitationFormSent",
      },
      {
        key: "declined",
        label: "Declined",
        note: "The user declined, so the server gets nothing back.",
        demo: "ElicitationFormDeclined",
      },
      {
        key: "long-content",
        label: "Long request",
        note: "A long server name truncates while the message, value, and choices wrap.",
        demo: "ElicitationFormLongRequest",
      },
    ],
    wired: {
      load: () => import("../wired/elicitation-form"),
      demo: "WiredElicitationForm",
    },
  }),
  element({
    slug: "mcp-server-panel",
    load: () => import("./mcp-server-panel"),
    looks: [{ key: "default", label: "Default", demo: "McpServerPanelLive" }],
    states: [
      {
        key: "requires-action",
        label: "Needs auth",
        note: "A server waits on the user to authorize before its tools load.",
        demo: "McpServerPanelNeedsAuth",
      },
      {
        key: "connecting",
        label: "Connecting",
        note: "GitHub is connected while the other servers start up with no tools yet.",
        demo: "McpServerPanelConnecting",
      },
      {
        key: "failed",
        label: "Failed",
        note: "One server could not start, so it shows a red dot and no tools.",
        demo: "McpServerPanelFailed",
      },
      {
        key: "empty",
        label: "Empty",
        note: "No servers are configured, so only the header shows.",
        demo: "McpServerPanelEmpty",
      },
      {
        key: "long-content",
        label: "Many tools",
        note: "A long server name truncates and a long tool list wraps.",
        demo: "McpServerPanelManyTools",
      },
    ],
    wired: {
      load: () => import("../wired/mcp-server-panel"),
      demo: "WiredMcpServerPanel",
    },
  }),
  element({
    slug: "tool-error",
    load: () => import("./tool-error"),
    looks: [{ key: "default", label: "Default", demo: "ToolErrorLive" }],
    states: [
      {
        key: "retrying",
        label: "Retrying",
        note: "A retry is in flight, so the button spins and cannot be pressed again.",
        demo: "ToolErrorRetrying",
      },
      {
        key: "final-attempt",
        label: "Final attempt",
        note: "The last allowed attempt also failed, so Retry is disabled.",
        demo: "ToolErrorFinalAttempt",
      },
      {
        key: "no-skip",
        label: "Required",
        note: "Without a skip handler the call has to succeed, so Skip is disabled.",
        demo: "ToolErrorRequired",
      },
      {
        key: "long-content",
        label: "Long error",
        note: "A long target truncates and a long stack trace wraps inside the error box.",
        demo: "ToolErrorLong",
      },
    ],
    wired: {
      load: () => import("../wired/tool-error"),
      demo: "WiredToolError",
    },
  }),
  element({
    slug: "permission-grant",
    load: () => import("./permission-grant"),
    looks: [{ key: "default", label: "Default", demo: "PermissionGrantLive" }],
    states: [
      {
        key: "session",
        label: "This session",
        note: "Granted until the session ends, then it asks again.",
        demo: "PermissionGrantSession",
      },
      {
        key: "always",
        label: "Always",
        note: "Granted permanently, so it will not ask again.",
        demo: "PermissionGrantAlways",
      },
      {
        key: "denied",
        label: "Denied",
        note: "The user refused, so the server never gets the capability.",
        demo: "PermissionGrantDenied",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a grant handler the request shows as pending with no buttons.",
        demo: "PermissionGrantReadOnly",
      },
      {
        key: "long-content",
        label: "Wide reach",
        note: "A long capability name and a long list of what it grants.",
        demo: "PermissionGrantWideReach",
      },
    ],
    wired: {
      load: () => import("../wired/permission-grant"),
      demo: "WiredPermissionGrant",
    },
  }),
  element({
    slug: "computer-use",
    load: () => import("./computer-use"),
    looks: [{ key: "default", label: "Default", demo: "ComputerUseLive" }],
    states: [
      {
        key: "empty",
        label: "Idle",
        note: "The screen is open but the agent has not acted yet, so there is no cursor or caption.",
        demo: "ComputerUseIdle",
      },
      {
        key: "first-step",
        label: "First step",
        note: "The first action, with no trail behind the cursor yet.",
        demo: "ComputerUseFirstStep",
      },
      {
        key: "last-step",
        label: "Last step",
        note: "The final action, with the two previous positions fading behind the cursor.",
        demo: "ComputerUseLastStep",
      },
      {
        key: "long-content",
        label: "Long target",
        note: "A long URL and a long action target truncate on one line.",
        demo: "ComputerUseLongTarget",
      },
    ],
    wired: {
      load: () => import("../wired/computer-use"),
      demo: "WiredComputerUse",
    },
  }),
  element({
    slug: "code-runner",
    load: () => import("./code-runner"),
    looks: [{ key: "default", label: "Default", demo: "CodeRunnerLive" }],
    states: [
      {
        key: "idle",
        label: "Not run",
        note: "The snippet has not been run, so there is no output section.",
        demo: "CodeRunnerNotRun",
      },
      {
        key: "running",
        label: "Running",
        note: "The snippet is executing and has printed nothing yet.",
        demo: "CodeRunnerRunning",
      },
      {
        key: "error",
        label: "Failed",
        note: "The snippet threw, so the output is the error in red.",
        demo: "CodeRunnerFailed",
      },
      {
        key: "empty-output",
        label: "No output",
        note: "The snippet ran cleanly but printed nothing.",
        demo: "CodeRunnerNoOutput",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a run handler the play button is gone and only the result shows.",
        demo: "CodeRunnerReadOnly",
      },
      {
        key: "long-content",
        label: "Long output",
        note: "Wide code and many output lines scroll sideways inside the card.",
        demo: "CodeRunnerLongOutput",
      },
    ],
    wired: {
      load: () => import("../wired/code-runner"),
      demo: "WiredCodeRunner",
    },
  }),
  element({
    slug: "web-search",
    load: () => import("./web-search"),
    looks: [{ key: "default", label: "Default", demo: "WebSearchLive" }],
    states: [
      {
        key: "searching",
        label: "Searching",
        note: "The query is sent and no result has come back yet.",
        demo: "WebSearchSearching",
      },
      {
        key: "partial",
        label: "Partial",
        note: "Two results have landed while the search is still running.",
        demo: "WebSearchPartial",
      },
      {
        key: "success",
        label: "Done",
        note: "The search finished with every source read.",
        demo: "WebSearchDone",
      },
      {
        key: "no-results",
        label: "No results",
        note: "The search finished without finding a source.",
        demo: "WebSearchNoResults",
      },
      {
        key: "long-content",
        label: "Long titles",
        note: "A long query wraps and long result titles truncate inside the same width.",
        demo: "WebSearchLongTitles",
      },
    ],
    wired: {
      load: () => import("../wired/web-search"),
      demo: "WiredWebSearch",
    },
  }),
  element({
    slug: "inline-citation",
    load: () => import("./inline-citation"),
    looks: [{ key: "default", label: "Default", demo: "InlineCitationLive" }],
    states: [
      {
        key: "open",
        label: "Open",
        note: "A citation with its preview open, showing domain, date, and a link.",
        demo: "InlineCitationOpen",
      },
      {
        key: "no-metadata",
        label: "No metadata",
        note: "A source with no URL, domain, or date shows only its title and snippet.",
        demo: "InlineCitationNoMetadata",
      },
      {
        key: "many-sources",
        label: "Many sources",
        note: "One sentence backed by several sources in a row.",
        demo: "InlineCitationManySources",
      },
      {
        key: "long-content",
        label: "Long snippet",
        note: "A long title and snippet stay inside the fixed preview width.",
        demo: "InlineCitationLongSnippet",
      },
    ],
    wired: {
      load: () => import("../wired/inline-citation"),
      demo: "WiredInlineCitation",
    },
  }),
  element({
    slug: "link-preview",
    load: () => import("./link-preview"),
    looks: [
      { key: "card", label: "Card", demo: "LinkPreviewLive" },
      { key: "compact", label: "Compact", demo: "LinkPreviewLive" },
    ],
    states: [
      {
        key: "no-image",
        label: "No image",
        note: "The page has no preview image, so the preview shows text only.",
        demo: "LinkPreviewNoImage",
      },
      {
        key: "url-only",
        label: "URL only",
        note: "Nothing could be unfurled, so the host stands in for the title.",
        demo: "LinkPreviewUrlOnly",
      },
      {
        key: "long-content",
        label: "Long text",
        note: "A long title and description clamp to two lines each.",
        demo: "LinkPreviewLongText",
      },
    ],
    wired: {
      load: () => import("../wired/link-preview"),
      demo: "WiredLinkPreview",
    },
  }),
  element({
    slug: "image-generation",
    load: () => import("./image-generation"),
    looks: [{ key: "default", label: "Default", demo: "ImageGenerationLive" }],
    states: [
      {
        key: "generating",
        label: "Generating",
        note: "The dot grid holds the frame while the image is still rendering.",
        demo: "ImageGenerationGenerating",
      },
      {
        key: "success",
        label: "Done",
        note: "The finished image with its prompt and a regenerate button.",
        demo: "ImageGenerationDone",
      },
      {
        key: "no-regenerate",
        label: "Read only",
        note: "Without a regenerate handler the image is final and the button is hidden.",
        demo: "ImageGenerationReadOnly",
      },
      {
        key: "long-content",
        label: "Long prompt",
        note: "A long prompt truncates to one line beside the button.",
        demo: "ImageGenerationLongPrompt",
      },
    ],
    wired: {
      load: () => import("../wired/image-generation"),
      demo: "WiredImageGeneration",
    },
  }),
  element({
    slug: "image-gallery",
    load: () => import("./image-gallery"),
    looks: [{ key: "default", label: "Default", demo: "ImageGalleryLive" }],
    states: [
      {
        key: "single",
        label: "Single image",
        note: "Only one image came back, so the grid holds a single tile.",
        demo: "ImageGallerySingleImage",
      },
      {
        key: "full-grid",
        label: "Full grid",
        note: "Six images fill the grid with no overflow tile.",
        demo: "ImageGalleryFullGrid",
      },
      {
        key: "error",
        label: "Broken image",
        note: "An image that fails to load shows a placeholder in its tile.",
        demo: "ImageGalleryBrokenImage",
      },
    ],
    wired: {
      load: () => import("../wired/image-gallery"),
      demo: "WiredImageGallery",
    },
  }),
  element({
    slug: "retrieval-chunks",
    load: () => import("./retrieval-chunks"),
    looks: [{ key: "default", label: "Default", demo: "RetrievalChunksLive" }],
    states: [
      {
        key: "searching",
        label: "Retrieving",
        note: "The query is out and no passage has come back yet.",
        demo: "RetrievalChunksRetrieving",
      },
      {
        key: "partial",
        label: "Partial",
        note: "Two passages have landed while retrieval is still running.",
        demo: "RetrievalChunksPartial",
      },
      {
        key: "empty",
        label: "Empty",
        note: "Retrieval finished and nothing scored above the threshold.",
        demo: "RetrievalChunksEmpty",
      },
      {
        key: "low-confidence",
        label: "Low scores",
        note: "Every passage scored below 0.80, so none is marked as a strong match.",
        demo: "RetrievalChunksLowScores",
      },
      {
        key: "long-content",
        label: "Long passages",
        note: "Long file names truncate and long passages clamp to two lines.",
        demo: "RetrievalChunksLongPassages",
      },
    ],
    wired: {
      load: () => import("../wired/retrieval-chunks"),
      demo: "WiredRetrievalChunks",
    },
  }),
  element({
    slug: "document-reference",
    load: () => import("./document-reference"),
    looks: [
      { key: "default", label: "Default", demo: "DocumentReferenceLive" },
    ],
    states: [
      {
        key: "single",
        label: "One passage",
        note: "The answer cites a single passage from the document.",
        demo: "DocumentReferenceOnePassage",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a jump handler the passages are plain text, not buttons.",
        demo: "DocumentReferenceReadOnly",
      },
      {
        key: "same-page",
        label: "Same page",
        note: "Two passages from one page: the first is current until the other is clicked.",
        demo: "DocumentReferenceSamePage",
      },
      {
        key: "long-content",
        label: "Long quote",
        note: "A long file name truncates and a long quote wraps in full.",
        demo: "DocumentReferenceLongQuote",
      },
    ],
    wired: {
      load: () => import("../wired/document-reference"),
      demo: "WiredDocumentReference",
    },
  }),
  element({
    slug: "memory-chips",
    load: () => import("./memory-chips"),
    looks: [{ key: "default", label: "Default", demo: "MemoryChipsLive" }],
    states: [
      {
        key: "existing-only",
        label: "Nothing new",
        note: "The turn wrote no memory, so only what was already known shows.",
        demo: "MemoryChipsNothingNew",
      },
      {
        key: "updated",
        label: "Updated",
        note: "A stored memory was rewritten during the turn and counts as new.",
        demo: "MemoryChipsUpdated",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a forget handler the chips cannot be removed.",
        demo: "MemoryChipsReadOnly",
      },
      {
        key: "empty",
        label: "Empty",
        note: "Nothing is remembered yet, so only the header shows.",
        demo: "MemoryChipsEmpty",
      },
      {
        key: "long-content",
        label: "Many memories",
        note: "Many chips, some long, wrap across several rows.",
        demo: "MemoryChipsManyMemories",
      },
    ],
    wired: {
      load: () => import("../wired/memory-chips"),
      demo: "WiredMemoryChips",
    },
  }),
  element({
    slug: "research-report",
    load: () => import("./research-report"),
    looks: [{ key: "default", label: "Default", demo: "ResearchReportLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "No sections are planned yet, so the header reads 0/0 with no rows.",
        demo: "ResearchReportEmpty",
      },
      {
        key: "outline",
        label: "Outline",
        note: "The outline is set and the first section has started writing.",
        demo: "ResearchReportOutline",
      },
      {
        key: "partial",
        label: "Partial",
        note: "Two sections are written, one is in progress, and one is waiting.",
        demo: "ResearchReportPartial",
      },
      {
        key: "success",
        label: "Done",
        note: "Every section is written with its sources counted.",
        demo: "ResearchReportDone",
      },
      {
        key: "long-content",
        label: "Long sections",
        note: "Long headings truncate and long previews wrap under them.",
        demo: "ResearchReportLongSections",
      },
    ],
    wired: {
      load: () => import("../wired/research-report"),
      demo: "WiredResearchReport",
    },
  }),
  element({
    slug: "map-answer",
    load: () => import("./map-answer"),
    looks: [{ key: "default", label: "Default", demo: "MapAnswerLive" }],
    states: [
      {
        key: "single",
        label: "One place",
        note: "A single location answer with no route to draw.",
        demo: "MapAnswerOnePlace",
      },
      {
        key: "no-route",
        label: "No route",
        note: "Several places listed as options, with no route between them.",
        demo: "MapAnswerNoRoute",
      },
      {
        key: "empty",
        label: "Empty",
        note: "No pins came back, so the map and the list are empty.",
        demo: "MapAnswerEmpty",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a select handler the pins and rows cannot be picked.",
        demo: "MapAnswerReadOnly",
      },
      {
        key: "long-content",
        label: "Many stops",
        note: "A longer route where long names truncate beside their times.",
        demo: "MapAnswerManyStops",
      },
    ],
    wired: {
      load: () => import("../wired/map-answer"),
      demo: "WiredMapAnswer",
    },
  }),
  element({
    slug: "geo-map",
    load: () => import("./geo-map"),
    looks: [{ key: "default", label: "Default", demo: "GeoMapLive" }],
    states: [
      {
        key: "single",
        label: "One place",
        note: "A single place centers the map at street zoom.",
        demo: "GeoMapOnePlace",
      },
      {
        key: "empty",
        label: "Empty",
        note: "Nothing to plot, so the map falls back to a world view and the list is empty.",
        demo: "GeoMapEmpty",
      },
      {
        key: "invalid-coordinates",
        label: "Bad coordinates",
        note: "A place with out-of-range coordinates is dropped from the map and the list.",
        demo: "GeoMapBadCoordinates",
      },
      {
        key: "long-content",
        label: "Long route",
        note: "A multi-city route with long names that wrap in the list.",
        demo: "GeoMapLongRoute",
      },
    ],
    wired: {
      load: () => import("../wired/geo-map"),
      demo: "WiredGeoMap",
    },
  }),
  element({
    slug: "data-table",
    load: () => import("./data-table"),
    looks: [{ key: "default", label: "Default", demo: "DataTableLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "The tool returned columns but no rows.",
        demo: "DataTableEmpty",
      },
      {
        key: "partial",
        label: "Missing values",
        note: "Some cells are null or missing and render as a placeholder.",
        demo: "DataTableMissingValues",
      },
      {
        key: "long-content",
        label: "Rich cells",
        note: "Links, badges, lists, booleans, and relative dates with a long title in the first column.",
        demo: "DataTableRichCells",
      },
      {
        key: "narrow",
        label: "Narrow",
        note: "In a narrow column each row becomes a card.",
        demo: "DataTableNarrow",
      },
    ],
    wired: {
      load: () => import("../wired/data-table"),
      demo: "WiredDataTable",
    },
  }),
  element({
    slug: "number-ticker",
    load: () => import("./number-ticker"),
    looks: [{ key: "default", label: "Default", demo: "NumberTickerLive" }],
    states: [
      {
        key: "zero",
        label: "Zero",
        note: "Nothing counted yet.",
        demo: "NumberTickerZero",
      },
      {
        key: "long-content",
        label: "Large value",
        note: "A ten-digit count with group separators.",
        demo: "NumberTickerLargeValue",
      },
      {
        key: "negative",
        label: "Negative",
        note: "A count below zero keeps its sign.",
        demo: "NumberTickerNegative",
      },
      {
        key: "decimal",
        label: "Decimal",
        note: "A fractional value rolls each digit around the point.",
        demo: "NumberTickerDecimal",
      },
    ],
    wired: {
      load: () => import("../wired/number-ticker"),
      demo: "WiredNumberTicker",
    },
  }),
  element({
    slug: "chart",
    load: () => import("./chart"),
    looks: [
      { key: "area", label: "Area", demo: "ChartLive" },
      { key: "line", label: "Line", demo: "ChartLive" },
      { key: "bars", label: "Bars", demo: "ChartLive" },
    ],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "Only the first six points of the series have arrived.",
        demo: "ChartStreaming",
      },
      {
        key: "single-point",
        label: "Single point",
        note: "The series has one value, so there is no line yet.",
        demo: "ChartSinglePoint",
        only: ["area", "line"],
      },
      {
        key: "bad-trend",
        label: "Bad trend",
        note: "Latency went up, which is bad news, so the change reads red.",
        demo: "ChartBadTrend",
      },
      {
        key: "flat",
        label: "Flat",
        note: "No change over the period, so the delta stays neutral.",
        demo: "ChartFlat",
      },
      {
        key: "empty",
        label: "Empty",
        note: "No data has arrived, so only the label, value and baseline show.",
        demo: "ChartEmpty",
      },
      {
        key: "all-zero",
        label: "All zero",
        note: "Every point in the series is zero.",
        demo: "ChartAllZero",
      },
    ],
    wired: {
      load: () => import("../wired/chart"),
      demo: "WiredChart",
    },
  }),
  element({
    slug: "media-player",
    load: () => import("./media-player"),
    looks: [
      { key: "audio", label: "Audio", demo: "MediaPlayerLive" },
      { key: "video", label: "Video", demo: "MediaPlayerLive" },
    ],
    states: [
      {
        key: "error",
        label: "Can't play",
        note: "The source failed to load, so playback and seeking are disabled.",
        demo: "MediaPlayerCantPlay",
      },
      {
        key: "long-content",
        label: "Long title",
        note: "A title longer than the player truncates.",
        demo: "MediaPlayerLongTitle",
      },
      {
        key: "portrait-video",
        label: "Portrait video",
        note: "A 9:16 video keeps its frame and letterboxes the content.",
        demo: "MediaPlayerPortraitVideo",
        only: ["video"],
      },
      {
        key: "untitled-video",
        label: "No title",
        note: "A video sent without a title shows only its length under the frame.",
        demo: "MediaPlayerNoTitle",
        only: ["video"],
      },
    ],
    wired: {
      load: () => import("../wired/media-player"),
      demo: "WiredMediaPlayer",
    },
  }),
  element({
    slug: "web-preview",
    load: () => import("./web-preview"),
    looks: [{ key: "default", label: "Default", demo: "WebPreviewLive" }],
    states: [
      {
        key: "loading",
        label: "Loading",
        note: "The frame is still loading, so the content is hidden behind a placeholder.",
        demo: "WebPreviewLoading",
      },
      {
        key: "loaded",
        label: "Loaded",
        note: "The preview finished loading and shows its content.",
        demo: "WebPreviewLoaded",
      },
      {
        key: "sandboxed-frame",
        label: "Sandboxed frame",
        note: "The child is a sandboxed iframe holding model-written markup.",
        demo: "WebPreviewSandboxedFrame",
      },
      {
        key: "long-content",
        label: "Long URL",
        note: "A long origin and path truncate inside the URL bar.",
        demo: "WebPreviewLongURL",
      },
    ],
    wired: {
      load: () => import("../wired/web-preview"),
      demo: "WiredWebPreview",
    },
  }),
  element({
    slug: "diagram",
    load: () => import("./diagram"),
    looks: [{ key: "default", label: "Default", demo: "DiagramLive" }],
    states: [
      {
        key: "zoomed-in",
        label: "Zoomed in",
        note: "At 160% the drawing is larger than the frame and clips at the edges.",
        demo: "DiagramZoomedIn",
      },
      {
        key: "zoomed-out",
        label: "Zoomed out",
        note: "At 60% the whole drawing sits small inside the frame.",
        demo: "DiagramZoomedOut",
      },
      {
        key: "no-expand",
        label: "No fullscreen",
        note: "Without an expand handler the fullscreen button is disabled.",
        demo: "DiagramNoFullscreen",
      },
      {
        key: "long-content",
        label: "Long title",
        note: "A long title truncates before the zoom controls.",
        demo: "DiagramLongTitle",
      },
    ],
    wired: {
      load: () => import("../wired/diagram"),
      demo: "WiredDiagram",
    },
  }),
  element({
    slug: "flow-graph",
    load: () => import("./flow-graph"),
    looks: [{ key: "default", label: "Default", demo: "FlowGraphLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "Only the first two nodes have arrived, and the other edges stay faint.",
        demo: "FlowGraphStreaming",
      },
      {
        key: "pending",
        label: "Not started",
        note: "Every node is laid out but none has run yet.",
        demo: "FlowGraphNotStarted",
      },
      {
        key: "running",
        label: "Running",
        note: "Both branches are in flight at once before they rejoin.",
        demo: "FlowGraphRunning",
      },
      {
        key: "success",
        label: "Done",
        note: "Every node has finished.",
        demo: "FlowGraphDone",
      },
      {
        key: "long-content",
        label: "Wide graph",
        note: "A graph wider than the card scrolls sideways.",
        demo: "FlowGraphWideGraph",
      },
    ],
    wired: {
      load: () => import("../wired/flow-graph"),
      demo: "WiredFlowGraph",
    },
  }),
  element({
    slug: "activity-graph",
    load: () => import("./activity-graph"),
    looks: [{ key: "default", label: "Default", demo: "ActivityGraphLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "No runs in the range, so every cell is at the lowest level.",
        demo: "ActivityGraphEmpty",
      },
      {
        key: "sparse",
        label: "Sparse",
        note: "A handful of active days in an otherwise quiet half-year.",
        demo: "ActivityGraphSparse",
      },
      {
        key: "short-range",
        label: "Four weeks",
        note: "A short range draws only a few columns.",
        demo: "ActivityGraphFourWeeks",
      },
      {
        key: "long-content",
        label: "Full year",
        note: "A year of weeks overflows the card and opens scrolled to the newest.",
        demo: "ActivityGraphFullYear",
      },
    ],
    wired: {
      load: () => import("../wired/activity-graph"),
      demo: "WiredActivityGraph",
    },
  }),
  element({
    slug: "math-block",
    load: () => import("./math-block"),
    looks: [{ key: "default", label: "Default", demo: "MathBlockLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "The first step has arrived and the rest of the working is still coming.",
        demo: "MathBlockStreaming",
      },
      {
        key: "complete",
        label: "Complete",
        note: "Every step of the derivation is shown.",
        demo: "MathBlockComplete",
      },
      {
        key: "bare",
        label: "No label",
        note: "A single expression with no label or step notes.",
        demo: "MathBlockNoLabel",
      },
      {
        key: "long-content",
        label: "Long expression",
        note: "An expression wider than the card scrolls on its own line.",
        demo: "MathBlockLongExpression",
      },
    ],
    wired: {
      load: () => import("../wired/math-block"),
      demo: "WiredMathBlock",
    },
  }),
  element({
    slug: "spec-sheet",
    load: () => import("./spec-sheet"),
    looks: [{ key: "default", label: "Default", demo: "SpecSheetLive" }],
    states: [
      {
        key: "loading",
        label: "Empty",
        note: "The title is in but no rows have streamed.",
        demo: "SpecSheetEmpty",
      },
      {
        key: "streaming",
        label: "Streaming",
        note: "Three of six rows have arrived.",
        demo: "SpecSheetStreaming",
      },
      {
        key: "no-subtitle",
        label: "No subtitle",
        note: "A sheet with a title only and a short list of rows.",
        demo: "SpecSheetNoSubtitle",
      },
      {
        key: "long-content",
        label: "Long values",
        note: "Long labels and values wrap instead of pushing the card wider.",
        demo: "SpecSheetLongValues",
      },
    ],
    wired: {
      load: () => import("../wired/spec-sheet"),
      demo: "WiredSpecSheet",
    },
  }),
  element({
    slug: "comparison-card",
    load: () => import("./comparison-card"),
    looks: [{ key: "default", label: "Default", demo: "ComparisonCardLive" }],
    states: [
      {
        key: "no-pick",
        label: "No pick",
        note: "Neither option is marked as the pick, and the reason explains why.",
        demo: "ComparisonCardNoPick",
      },
      {
        key: "three-options",
        label: "Three options",
        note: "A third option narrows every column.",
        demo: "ComparisonCardThreeOptions",
      },
      {
        key: "missing-traits",
        label: "Mostly missing",
        note: "An option that lacks most traits shows them as absent.",
        demo: "ComparisonCardMostlyMissing",
      },
      {
        key: "long-content",
        label: "Long text",
        note: "Long names, headlines, and traits truncate inside their columns.",
        demo: "ComparisonCardLongText",
      },
    ],
    wired: {
      load: () => import("../wired/comparison-card"),
      demo: "WiredComparisonCard",
    },
  }),
  element({
    slug: "timeline",
    load: () => import("./timeline"),
    looks: [{ key: "default", label: "Default", demo: "TimelineLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "Two events have arrived and the rest are still coming.",
        demo: "TimelineStreaming",
      },
      {
        key: "complete",
        label: "All past",
        note: "Every event has already happened.",
        demo: "TimelineAllPast",
      },
      {
        key: "upcoming",
        label: "All upcoming",
        note: "Nothing has happened yet, so every event is still ahead.",
        demo: "TimelineAllUpcoming",
      },
      {
        key: "single",
        label: "Single event",
        note: "One event draws no connecting line.",
        demo: "TimelineSingleEvent",
      },
      {
        key: "long-content",
        label: "Long detail",
        note: "Long titles and details wrap within the event column.",
        demo: "TimelineLongDetail",
      },
    ],
    wired: {
      load: () => import("../wired/timeline"),
      demo: "WiredTimeline",
    },
  }),
  element({
    slug: "job-progress",
    load: () => import("./job-progress"),
    looks: [{ key: "default", label: "Default", demo: "JobProgressLive" }],
    states: [
      {
        key: "starting",
        label: "Starting",
        note: "The job has just been queued and the first stage has no progress yet.",
        demo: "JobProgressStarting",
      },
      {
        key: "running",
        label: "Running",
        note: "Midway through the build with an ETA and a cancel button.",
        demo: "JobProgressRunning",
      },
      {
        key: "success",
        label: "Done",
        note: "Every stage finished and the bar is full.",
        demo: "JobProgressDone",
      },
      {
        key: "partial",
        label: "Partial",
        note: "The job ended with only some of its work done.",
        demo: "JobProgressPartial",
      },
      {
        key: "error",
        label: "Failed",
        note: "A stage failed and the job stopped there.",
        demo: "JobProgressFailed",
      },
      {
        key: "cancelled",
        label: "Cancelled",
        note: "The user cancelled the job during install.",
        demo: "JobProgressCancelled",
      },
      {
        key: "no-cancel",
        label: "No cancel",
        note: "A job that cannot be stopped shows no cancel button.",
        demo: "JobProgressNoCancel",
      },
    ],
    wired: {
      load: () => import("../wired/job-progress"),
      demo: "WiredJobProgress",
    },
  }),
  element({
    slug: "score-breakdown",
    load: () => import("./score-breakdown"),
    looks: [{ key: "default", label: "Default", demo: "ScoreBreakdownLive" }],
    states: [
      {
        key: "streaming",
        label: "Streaming",
        note: "The verdict is in and only the first criterion has arrived.",
        demo: "ScoreBreakdownStreaming",
      },
      {
        key: "mixed",
        label: "Mixed",
        note: "A middling score reads amber.",
        demo: "ScoreBreakdownMixed",
      },
      {
        key: "failing",
        label: "Failing",
        note: "A low score reads red, with the criteria that pulled it down.",
        demo: "ScoreBreakdownFailing",
      },
      {
        key: "long-content",
        label: "Long criteria",
        note: "Long labels truncate and long notes wrap under their bars.",
        demo: "ScoreBreakdownLongCriteria",
      },
    ],
    wired: {
      load: () => import("../wired/score-breakdown"),
      demo: "WiredScoreBreakdown",
    },
  }),
  element({
    slug: "agent-plan",
    load: () => import("./agent-plan"),
    looks: [{ key: "default", label: "Default", demo: "AgentPlanLive" }],
    states: [
      {
        key: "in-progress",
        label: "In progress",
        note: "Two steps are done and the third is running with its detail shown.",
        demo: "AgentPlanInProgress",
      },
      {
        key: "success",
        label: "Done",
        note: "Every step is complete.",
        demo: "AgentPlanDone",
      },
      {
        key: "empty",
        label: "Empty",
        note: "A plan with no steps yet.",
        demo: "AgentPlanEmpty",
      },
      {
        key: "long-content",
        label: "Long steps",
        note: "Long step labels and a long description wrap inside the same width.",
        demo: "AgentPlanLongSteps",
      },
    ],
    wired: {
      load: () => import("../wired/agent-plan"),
      demo: "WiredAgentPlan",
    },
  }),
  element({
    slug: "subagent-list",
    load: () => import("./subagent-list"),
    looks: [{ key: "default", label: "Default", demo: "SubagentListLive" }],
    states: [
      {
        key: "starting",
        label: "Starting",
        note: "All workers just launched and none has made progress.",
        demo: "SubagentListStarting",
      },
      {
        key: "partial",
        label: "Partly done",
        note: "One worker finished while the others are still running.",
        demo: "SubagentListPartlyDone",
      },
      {
        key: "summarizing",
        label: "Summarizing",
        note: "Every worker finished and the summary agent is combining their results.",
        demo: "SubagentListSummarizing",
      },
      {
        key: "long-content",
        label: "Long names",
        note: "Long worker names truncate and many workers stack in one column.",
        demo: "SubagentListLongNames",
      },
    ],
    wired: {
      load: () => import("../wired/subagent-list"),
      demo: "WiredSubagentList",
    },
  }),
  element({
    slug: "task-card",
    load: () => import("./task-card"),
    looks: [{ key: "default", label: "Default", demo: "TaskCardLive" }],
    states: [
      {
        key: "running",
        label: "Working",
        note: "The task is in flight with no result yet.",
        demo: "TaskCardWorking",
      },
      {
        key: "requires-action",
        label: "Waiting",
        note: "The task paused until the user answers.",
        demo: "TaskCardWaiting",
      },
      {
        key: "success",
        label: "Done",
        note: "A finished task opened to show its transcript and result.",
        demo: "TaskCardDone",
      },
      {
        key: "error",
        label: "Failed",
        note: "The task stopped with an error as its result.",
        demo: "TaskCardFailed",
      },
      {
        key: "cancelled",
        label: "Cancelled",
        note: "The user stopped the task before it finished.",
        demo: "TaskCardCancelled",
      },
      {
        key: "long-content",
        label: "Long label",
        note: "A long label and meta truncate in the header.",
        demo: "TaskCardLongLabel",
      },
    ],
    wired: {
      load: () => import("../wired/task-card"),
      demo: "WiredTaskCard",
      item: "task-card",
    },
  }),
  element({
    slug: "agent-status",
    load: () => import("./agent-status"),
    looks: [{ key: "default", label: "Default", demo: "AgentStatusLive" }],
    states: [
      {
        key: "running",
        label: "Working",
        note: "The agent is busy and shows how long it has been at it.",
        demo: "AgentStatusWorking",
      },
      {
        key: "requires-action",
        label: "Waiting",
        note: "The agent is blocked until the user approves a step.",
        demo: "AgentStatusWaiting",
      },
      {
        key: "success",
        label: "Done",
        note: "The run finished and the timer is hidden.",
        demo: "AgentStatusDone",
      },
      {
        key: "error",
        label: "Failed",
        note: "The run ended with an error, and the status dot becomes a red X.",
        demo: "AgentStatusFailed",
      },
      {
        key: "long-content",
        label: "Long label",
        note: "A long status truncates inside the pill.",
        demo: "AgentStatusLongLabel",
      },
    ],
    wired: {
      load: () => import("../wired/agent-status"),
      demo: "WiredAgentStatus",
      item: "agent-status",
    },
  }),
  element({
    slug: "approval-card",
    load: () => import("./approval-card"),
    looks: [
      { key: "command", label: "Command", demo: "ApprovalCardLive" },
      { key: "destructive", label: "Destructive", demo: "ApprovalCardLive" },
    ],
    states: [
      {
        key: "running",
        label: "Running",
        note: "The action was approved and is still running.",
        demo: "ApprovalCardRunning",
      },
      {
        key: "success",
        label: "Done",
        note: "The approved action finished.",
        demo: "ApprovalCardDone",
      },
      {
        key: "denied",
        label: "Denied",
        note: "The user refused, so nothing ran.",
        demo: "ApprovalCardDenied",
      },
      {
        key: "long-content",
        label: "Long command",
        note: "A command longer than the card wraps or scrolls without breaking the layout.",
        demo: "ApprovalCardLongCommand",
        only: ["command"],
      },
    ],
    wired: {
      load: () => import("../wired/approval-card"),
      demo: "WiredApprovalCard",
    },
  }),
  element({
    slug: "option-list",
    load: () => import("./option-list"),
    looks: [
      { key: "single", label: "Single", demo: "OptionListLive" },
      { key: "multiple", label: "Multiple", demo: "OptionListLive" },
    ],
    states: [
      {
        key: "disabled-option",
        label: "Unavailable",
        note: "One option cannot be picked right now.",
        demo: "OptionListUnavailable",
      },
      {
        key: "max-reached",
        label: "Limit reached",
        note: "Three of three picks are made, so the remaining options are locked.",
        demo: "OptionListLimitReached",
        only: ["multiple"],
      },
      {
        key: "below-minimum",
        label: "Below minimum",
        note: "Confirm stays inactive until at least two reviewers are picked.",
        demo: "OptionListBelowMinimum",
        only: ["multiple"],
      },
      {
        key: "success",
        label: "Answered",
        note: "The answer is committed and stays as a receipt.",
        demo: "OptionListAnswered",
      },
      {
        key: "empty-receipt",
        label: "Nothing picked",
        note: "A receipt where the answer was an empty selection.",
        demo: "OptionListNothingPicked",
        only: ["multiple"],
      },
      {
        key: "read-only",
        label: "Read only",
        note: "With nothing to confirm, the list only shows its options.",
        demo: "OptionListReadOnly",
      },
      {
        key: "long-content",
        label: "Long options",
        note: "Long labels and descriptions wrap inside the card.",
        demo: "OptionListLongOptions",
      },
    ],
    wired: {
      load: () => import("../wired/option-list"),
      demo: "WiredOptionList",
    },
  }),
  element({
    slug: "question-flow",
    load: () => import("./question-flow"),
    looks: [{ key: "default", label: "Default", demo: "QuestionFlowLive" }],
    states: [
      {
        key: "prefilled",
        label: "Prefilled",
        note: "The first question opens with a suggested answer already marked.",
        demo: "QuestionFlowPrefilled",
      },
      {
        key: "multiple-pick",
        label: "Multiple pick",
        note: "A single-question flow that takes several answers and submits them.",
        demo: "QuestionFlowMultiplePick",
      },
      {
        key: "success",
        label: "Answered",
        note: "Every answer stays as a read-only receipt.",
        demo: "QuestionFlowAnswered",
      },
      {
        key: "partial-receipt",
        label: "Partial answers",
        note: "A receipt leaves out a question that got no answer.",
        demo: "QuestionFlowPartialAnswers",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a complete handler every question is listed at once for display.",
        demo: "QuestionFlowReadOnly",
      },
      {
        key: "long-content",
        label: "Long question",
        note: "A long question, description, and options wrap inside the card.",
        demo: "QuestionFlowLongQuestion",
      },
    ],
    wired: {
      load: () => import("../wired/question-flow"),
      demo: "WiredQuestionFlow",
    },
  }),
  element({
    slug: "recommendation-card",
    load: () => import("./recommendation-card"),
    looks: [
      { key: "default", label: "Default", demo: "RecommendationCardLive" },
    ],
    states: [
      {
        key: "requires-action",
        label: "Pending",
        note: "The proposal waits for the user to accept or ask for alternatives.",
        demo: "RecommendationCardPending",
      },
      {
        key: "success",
        label: "Accepted",
        note: "The user said yes and the actions give way to a receipt.",
        demo: "RecommendationCardAccepted",
      },
      {
        key: "long-content",
        label: "Long rationale",
        note: "A long question and rationale wrap above the actions.",
        demo: "RecommendationCardLongRationale",
      },
    ],
    wired: {
      load: () => import("../wired/recommendation-card"),
      demo: "WiredRecommendationCard",
    },
  }),
  element({
    slug: "artifact-card",
    load: () => import("./artifact-card"),
    looks: [{ key: "default", label: "Default", demo: "ArtifactCardLive" }],
    states: [
      {
        key: "starting",
        label: "Just started",
        note: "Generation began and no words are written yet.",
        demo: "ArtifactCardJustStarted",
      },
      {
        key: "streaming",
        label: "Writing",
        note: "The document is still being generated and counts words as it goes.",
        demo: "ArtifactCardWriting",
      },
      {
        key: "success",
        label: "Written",
        note: "A finished version with its type, version, and age.",
        demo: "ArtifactCardWritten",
      },
      {
        key: "long-content",
        label: "Long title",
        note: "A long title truncates on one line while the meta wraps below it.",
        demo: "ArtifactCardLongTitle",
      },
    ],
    wired: {
      load: () => import("../wired/artifact-card"),
      demo: "WiredArtifactCard",
    },
  }),
  element({
    slug: "todo-list",
    load: () => import("./todo-list"),
    looks: [{ key: "default", label: "Default", demo: "TodoListLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "The list exists but has no items yet.",
        demo: "TodoListEmpty",
      },
      {
        key: "not-started",
        label: "Not started",
        note: "Every item is queued and none has begun.",
        demo: "TodoListNotStarted",
      },
      {
        key: "overflow",
        label: "Folded",
        note: "A long list folds finished and queued items behind a toggle but keeps the active one visible.",
        demo: "TodoListFolded",
      },
      {
        key: "error",
        label: "Failed",
        note: "An item failed with its reason and the run moved on.",
        demo: "TodoListFailed",
      },
      {
        key: "success",
        label: "Done",
        note: "Every item is complete.",
        demo: "TodoListDone",
      },
      {
        key: "long-content",
        label: "Long items",
        note: "Long item text and descriptions wrap without breaking the layout.",
        demo: "TodoListLongItems",
      },
    ],
    wired: {
      load: () => import("../wired/todo-list"),
      demo: "WiredTodoList",
    },
  }),
  element({
    slug: "agent-card",
    load: () => import("./agent-card"),
    looks: [{ key: "default", label: "Default", demo: "AgentCardLive" }],
    states: [
      {
        key: "success",
        label: "Connected",
        note: "The agent is already connected, so the button is inactive.",
        demo: "AgentCardConnected",
      },
      {
        key: "empty",
        label: "No skills",
        note: "An agent card that lists no skills.",
        demo: "AgentCardNoSkills",
      },
      {
        key: "long-content",
        label: "Long details",
        note: "Long names, skills, and endpoints truncate inside the card.",
        demo: "AgentCardLongDetails",
      },
    ],
    wired: {
      load: () => import("../wired/agent-card"),
      demo: "WiredAgentCard",
    },
  }),
  element({
    slug: "agent-handoff",
    load: () => import("./agent-handoff"),
    looks: [{ key: "default", label: "Default", demo: "AgentHandoffLive" }],
    states: [
      {
        key: "in-progress",
        label: "Handing off",
        note: "Control is passing and the receiving agent is highlighted.",
        demo: "AgentHandoffHandingOff",
      },
      {
        key: "success",
        label: "Settled",
        note: "The handoff is complete and the receiving agent now has control.",
        demo: "AgentHandoffSettled",
      },
      {
        key: "empty",
        label: "Nothing carried",
        note: "A handoff that passes control without any context.",
        demo: "AgentHandoffNothingCarried",
      },
      {
        key: "long-content",
        label: "Long context",
        note: "Long agent names, a long reason, and many carried items wrap in the column.",
        demo: "AgentHandoffLongContext",
      },
    ],
    wired: {
      load: () => import("../wired/agent-handoff"),
      demo: "WiredAgentHandoff",
    },
  }),
  element({
    slug: "background-inbox",
    load: () => import("./background-inbox"),
    looks: [{ key: "default", label: "Default", demo: "BackgroundInboxLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "Nothing is running in the background.",
        demo: "BackgroundInboxEmpty",
      },
      {
        key: "running",
        label: "In flight",
        note: "Every run is still going and none can be collected yet.",
        demo: "BackgroundInboxInFlight",
      },
      {
        key: "success",
        label: "All ready",
        note: "Every run finished and waits to be collected.",
        demo: "BackgroundInboxAllReady",
      },
      {
        key: "error",
        label: "Failed",
        note: "A run failed and shows why next to one still running.",
        demo: "BackgroundInboxFailed",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a collect handler the runs are listed but not clickable.",
        demo: "BackgroundInboxReadOnly",
      },
      {
        key: "long-content",
        label: "Long titles",
        note: "Long titles and summaries truncate on one line.",
        demo: "BackgroundInboxLongTitles",
      },
    ],
    wired: {
      load: () => import("../wired/background-inbox"),
      demo: "WiredBackgroundInbox",
    },
  }),
  element({
    slug: "checkpoint-history",
    load: () => import("./checkpoint-history"),
    looks: [
      { key: "default", label: "Default", demo: "CheckpointHistoryLive" },
    ],
    states: [
      {
        key: "latest",
        label: "At latest",
        note: "The current state is the newest checkpoint, so nothing is ahead.",
        demo: "CheckpointHistoryAtLatest",
      },
      {
        key: "restored",
        label: "Restored",
        note: "The user rolled back to the first checkpoint and later ones are dimmed.",
        demo: "CheckpointHistoryRestored",
      },
      {
        key: "single",
        label: "One checkpoint",
        note: "Only the starting point exists so far.",
        demo: "CheckpointHistoryOneCheckpoint",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a restore handler the history is display only.",
        demo: "CheckpointHistoryReadOnly",
      },
      {
        key: "long-content",
        label: "Long labels",
        note: "Long checkpoint labels truncate on one line.",
        demo: "CheckpointHistoryLongLabels",
      },
    ],
    wired: {
      load: () => import("../wired/checkpoint-history"),
      demo: "WiredCheckpointHistory",
    },
  }),
  element({
    slug: "schedule-card",
    load: () => import("./schedule-card"),
    looks: [{ key: "default", label: "Default", demo: "ScheduleCardLive" }],
    states: [
      {
        key: "empty",
        label: "Never run",
        note: "A new schedule with no runs yet.",
        demo: "ScheduleCardNeverRun",
      },
      {
        key: "disabled",
        label: "Paused",
        note: "The schedule is off, so the next run reads paused.",
        demo: "ScheduleCardPaused",
      },
      {
        key: "error",
        label: "Failing",
        note: "Every recent run failed.",
        demo: "ScheduleCardFailing",
      },
      {
        key: "long-content",
        label: "Long name",
        note: "A long name and cadence stay inside the card next to the switch.",
        demo: "ScheduleCardLongName",
      },
    ],
    wired: {
      load: () => import("../wired/schedule-card"),
      demo: "WiredScheduleCard",
    },
  }),
  element({
    slug: "trace-waterfall",
    load: () => import("./trace-waterfall"),
    looks: [{ key: "default", label: "Default", demo: "TraceWaterfallLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "The trace has started but no spans have been recorded yet.",
        demo: "TraceWaterfallEmpty",
      },
      {
        key: "streaming",
        label: "Streaming",
        note: "The run is still going, so only the first spans are in and the root and latest spans pulse.",
        demo: "TraceWaterfallStreaming",
      },
      {
        key: "success",
        label: "Completed",
        note: "Every span finished and the bars cover the whole run.",
        demo: "TraceWaterfallCompleted",
      },
      {
        key: "error",
        label: "Failed",
        note: "A tool call failed partway through and its parent ended with it.",
        demo: "TraceWaterfallFailed",
      },
      {
        key: "long-content",
        label: "Deep trace",
        note: "Deep nesting, long span names, and very short spans in a long run.",
        demo: "TraceWaterfallDeepTrace",
      },
    ],
    wired: {
      load: () => import("../wired/trace-waterfall"),
      demo: "WiredTraceWaterfall",
    },
  }),
  element({
    slug: "cost-meter",
    load: () => import("./cost-meter"),
    looks: [{ key: "default", label: "Default", demo: "CostMeterDefault" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "Nothing has been billed yet, so the bar is empty and there are no rows.",
        demo: "CostMeterEmpty",
      },
      {
        key: "single-model",
        label: "One model",
        note: "The whole run used one model, so it fills the bar.",
        demo: "CostMeterOneModel",
      },
      {
        key: "tiny-share",
        label: "Tiny share",
        note: "A model with a share too small to draw still gets its row.",
        demo: "CostMeterTinyShare",
      },
      {
        key: "long-content",
        label: "Many models",
        note: "Long model names and token counts truncate, and many rows stack below the meter.",
        demo: "CostMeterManyModels",
      },
    ],
    wired: {
      load: () => import("../wired/cost-meter"),
      demo: "WiredCostMeter",
    },
  }),
  element({
    slug: "quota-banner",
    load: () => import("./quota-banner"),
    looks: [{ key: "default", label: "Default", demo: "QuotaBannerLive" }],
    states: [
      {
        key: "plenty",
        label: "Plenty left",
        note: "Well under the limit, so the bar stays neutral.",
        demo: "QuotaBannerPlentyLeft",
      },
      {
        key: "nearly-out",
        label: "Nearly out",
        note: "Past 90 percent of the limit, so the count and bar turn amber.",
        demo: "QuotaBannerNearlyOut",
      },
      {
        key: "exhausted",
        label: "Exhausted",
        note: "The limit is used up, so the count and bar turn red until it resets.",
        demo: "QuotaBannerExhausted",
      },
      {
        key: "zero-limit",
        label: "Zero limit",
        note: "A zero limit reads zero left but stays neutral instead of exhausted.",
        demo: "QuotaBannerZeroLimit",
      },
      {
        key: "over-limit",
        label: "Over limit",
        note: "Usage past the limit still reads zero left and a full bar.",
        demo: "QuotaBannerOverLimit",
      },
    ],
    wired: {
      load: () => import("../wired/quota-banner"),
      demo: "WiredQuotaBanner",
    },
  }),
  element({
    slug: "voice-conversation",
    load: () => import("./voice-conversation"),
    looks: [
      { key: "default", label: "Default", demo: "VoiceConversationLive" },
    ],
    states: [
      {
        key: "connecting",
        label: "Connecting",
        note: "The call is opening the mic and nothing has been said yet.",
        demo: "VoiceConversationConnecting",
      },
      {
        key: "listening",
        label: "Listening",
        note: "The user is talking and the orb follows their voice level.",
        demo: "VoiceConversationListening",
      },
      {
        key: "thinking",
        label: "Thinking",
        note: "The user stopped talking and the reply is being prepared.",
        demo: "VoiceConversationThinking",
      },
      {
        key: "speaking",
        label: "Speaking",
        note: "The reply is playing and a tap on the orb interrupts it.",
        demo: "VoiceConversationSpeaking",
      },
      {
        key: "muted",
        label: "Muted",
        note: "The mic is off, so the hint reads Mic off while the call stays open.",
        demo: "VoiceConversationMuted",
      },
      {
        key: "disabled",
        label: "Disabled",
        note: "Without mute and end handlers both call buttons are disabled.",
        demo: "VoiceConversationNoControls",
      },
      {
        key: "long-content",
        label: "Long transcript",
        note: "Several long turns wrap inside the narrow call card.",
        demo: "VoiceConversationLongTranscript",
      },
    ],
    wired: {
      load: () => import("../wired/voice-conversation"),
      demo: "WiredVoiceConversation",
      item: "voice-conversation",
    },
  }),
  element({
    slug: "read-aloud",
    load: () => import("./read-aloud"),
    looks: [{ key: "default", label: "Default", demo: "ReadAloudLive" }],
    states: [
      {
        key: "ready",
        label: "Not started",
        note: "Playback has not started, so the first word is cued and the bar is empty.",
        demo: "ReadAloudNotStarted",
      },
      {
        key: "playing",
        label: "Playing",
        note: "Midway through, with the current word lit.",
        demo: "ReadAloudPlaying",
      },
      {
        key: "paused",
        label: "Paused",
        note: "Paused partway, holding the spoken word and position.",
        demo: "ReadAloudPaused",
      },
      {
        key: "fast",
        label: "Double speed",
        note: "Playing at 2x, which halves the duration.",
        demo: "ReadAloudDoubleSpeed",
      },
      {
        key: "success",
        label: "Finished",
        note: "Every word has been read and the bar is full.",
        demo: "ReadAloudFinished",
      },
      {
        key: "long-content",
        label: "Long answer",
        note: "A long answer wraps over many lines while the current word stays lit.",
        demo: "ReadAloudLongAnswer",
      },
    ],
    wired: {
      load: () => import("../wired/read-aloud"),
      demo: "WiredReadAloud",
    },
  }),
  element({
    slug: "canvas-split",
    load: () => import("./canvas-split"),
    looks: [{ key: "default", label: "Default", demo: "CanvasSplitLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "The canvas has opened but nothing is written yet.",
        demo: "CanvasSplitEmpty",
      },
      {
        key: "streaming",
        label: "Writing",
        note: "The document is partway written and still unsaved.",
        demo: "CanvasSplitWriting",
      },
      {
        key: "success",
        label: "Saved",
        note: "Writing finished and the version is saved.",
        demo: "CanvasSplitSaved",
      },
      {
        key: "disabled",
        label: "Read only",
        note: "Without copy or close handlers both header buttons are disabled.",
        demo: "CanvasSplitReadOnly",
      },
      {
        key: "long-content",
        label: "Long document",
        note: "A long title truncates and a long body scrolls inside the canvas.",
        demo: "CanvasSplitLongDocument",
      },
    ],
    wired: {
      load: () => import("../wired/canvas-split"),
      demo: "WiredCanvasSplit",
    },
  }),
  element({
    slug: "chat-panel",
    load: () => import("./chat-panel"),
    looks: [{ key: "default", label: "Default", demo: "ChatPanelLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "A new panel with no messages yet.",
        demo: "ChatPanelEmpty",
      },
      {
        key: "pending",
        label: "Waiting",
        note: "The question is sent and the reply has not started.",
        demo: "ChatPanelWaiting",
      },
      {
        key: "streaming",
        label: "Streaming",
        note: "The reply is partway through streaming in.",
        demo: "ChatPanelStreaming",
      },
      {
        key: "disabled",
        label: "Disabled",
        note: "Without a send handler the send button is disabled.",
        demo: "ChatPanelDisabled",
      },
      {
        key: "overflow",
        label: "Long thread",
        note: "More messages than fit, so the list scrolls above the composer.",
        demo: "ChatPanelLongThread",
      },
    ],
    wired: {
      load: () => import("../wired/chat-panel"),
      demo: "WiredChatPanel",
    },
  }),
  element({
    slug: "command-palette",
    load: () => import("./command-palette"),
    looks: [{ key: "default", label: "Default", demo: "CommandPaletteLive" }],
    states: [
      {
        key: "filtered",
        label: "Filtered",
        note: "A query keeps only matching commands, still grouped.",
        demo: "CommandPaletteFiltered",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "Nothing matches the query, so the list says so.",
        demo: "CommandPaletteNoMatches",
      },
      {
        key: "long-content",
        label: "Long list",
        note: "More commands than fit scroll inside the list, and long labels truncate.",
        demo: "CommandPaletteLongList",
      },
    ],
    wired: {
      load: () => import("../wired/command-palette"),
      demo: "WiredCommandPalette",
    },
  }),
  element({
    slug: "composer",
    load: () => import("./composer"),
    looks: [{ key: "default", label: "Default", demo: "ComposerLive" }],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "Nothing typed or attached, so send stays muted.",
        demo: "ComposerEmpty",
      },
      {
        key: "ready",
        label: "Ready",
        note: "Text and a file are staged and send is live.",
        demo: "ComposerReady",
      },
      {
        key: "streaming",
        label: "Streaming",
        note: "A reply is generating, so send turns into stop.",
        demo: "ComposerStreaming",
      },
      {
        key: "disabled",
        label: "No uploads",
        note: "Without an attach handler the plus button is disabled.",
        demo: "ComposerNoUploads",
      },
    ],
    wired: {
      load: () => import("../wired/composer"),
      demo: "WiredComposer",
    },
  }),
  element({
    slug: "composer-attachments",
    load: () => import("./composer-attachments"),
    looks: [
      { key: "default", label: "Default", demo: "ComposerAttachmentsLive" },
    ],
    states: [
      {
        key: "uploading",
        label: "Uploading",
        note: "Files still uploading show a spinner and a progress bar.",
        demo: "ComposerAttachmentsUploading",
      },
      {
        key: "error",
        label: "Failed",
        note: "A failed upload shows its error next to a file that made it.",
        demo: "ComposerAttachmentsFailed",
      },
      {
        key: "many-files",
        label: "Many files",
        note: "More files than fit on one row wrap onto the next.",
        demo: "ComposerAttachmentsManyFiles",
      },
      {
        key: "long-content",
        label: "Long name",
        note: "A long file name truncates inside its chip.",
        demo: "ComposerAttachmentsLongName",
      },
    ],
  }),
  element({
    slug: "composer-context",
    load: () => import("./composer-context"),
    looks: [{ key: "default", label: "Default", demo: "ComposerContextLive" }],
    states: [
      {
        key: "empty",
        label: "Fresh thread",
        note: "Only the system prompt and tools take space, so the ring is nearly empty.",
        demo: "ComposerContextFreshThread",
      },
      {
        key: "warning",
        label: "Near limit",
        note: "Past 85 percent of the window the ring turns red.",
        demo: "ComposerContextNearLimit",
      },
      {
        key: "full",
        label: "Full",
        note: "Usage passed the window, so the ring stays closed and red.",
        demo: "ComposerContextFull",
      },
    ],
  }),
  element({
    slug: "composer-mentions",
    load: () => import("./composer-mentions"),
    looks: [{ key: "default", label: "Default", demo: "ComposerMentionsLive" }],
    states: [
      {
        key: "filtered",
        label: "Filtered",
        note: "Letters after the @ narrow the list to matching names.",
        demo: "ComposerMentionsFiltered",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "Nobody matches the name, so the menu hides.",
        demo: "ComposerMentionsNoMatches",
      },
      {
        key: "long-content",
        label: "Long names",
        note: "Long names truncate and keep the role tag visible.",
        demo: "ComposerMentionsLongNames",
      },
    ],
  }),
  element({
    slug: "composer-model-picker",
    load: () => import("./composer-model-picker"),
    looks: [
      { key: "default", label: "Default", demo: "ComposerModelPickerLive" },
    ],
    states: [
      {
        key: "closed",
        label: "Closed",
        note: "The picker rests as a quiet label in the rail.",
        demo: "ComposerModelPickerClosed",
      },
      {
        key: "long-content",
        label: "Long names",
        note: "A longer list with a long model name selected.",
        demo: "ComposerModelPickerLongNames",
      },
    ],
  }),
  element({
    slug: "composer-slash-commands",
    load: () => import("./composer-slash-commands"),
    looks: [
      { key: "default", label: "Default", demo: "ComposerSlashCommandsLive" },
    ],
    states: [
      {
        key: "filtered",
        label: "Filtered",
        note: "Typing after the slash narrows the menu to one command.",
        demo: "ComposerSlashCommandsFiltered",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "No command starts with the query, so the menu hides.",
        demo: "ComposerSlashCommandsNoMatches",
      },
      {
        key: "long-content",
        label: "Long text",
        note: "Long descriptions truncate inside the menu width.",
        demo: "ComposerSlashCommandsLongText",
      },
    ],
  }),
  element({
    slug: "composer-voice",
    load: () => import("./composer-voice"),
    looks: [{ key: "default", label: "Default", demo: "ComposerVoiceLive" }],
    states: [
      {
        key: "recording",
        label: "Recording",
        note: "The mic is live and shows the elapsed recording time.",
        demo: "ComposerVoiceRecording",
      },
      {
        key: "transcribing",
        label: "Transcribing",
        note: "Recording stopped and the audio is turning into text.",
        demo: "ComposerVoiceTranscribing",
      },
      {
        key: "success",
        label: "Transcribed",
        note: "The transcript landed in the input, ready to edit or send.",
        demo: "ComposerVoiceTranscribed",
      },
    ],
  }),
  element({
    slug: "connection-state",
    load: () => import("./connection-state"),
    looks: [{ key: "default", label: "Default", demo: "ConnectionStateLive" }],
    states: [
      {
        key: "error",
        label: "Dropped",
        note: "The connection dropped while the run continues on the server.",
        demo: "ConnectionStateDropped",
      },
      {
        key: "pending",
        label: "Reconnecting",
        note: "A retry is in progress, on its third attempt.",
        demo: "ConnectionStateReconnecting",
      },
      {
        key: "success",
        label: "Resumed",
        note: "The stream picked back up with the tokens it missed.",
        demo: "ConnectionStateResumed",
      },
    ],
    wired: {
      load: () => import("../wired/connection-state"),
      demo: "WiredConnectionState",
    },
  }),
  element({
    slug: "context-breakdown",
    load: () => import("./context-breakdown"),
    looks: [{ key: "default", label: "Default", demo: "ContextBreakdownLive" }],
    states: [
      {
        key: "empty",
        label: "Fresh thread",
        note: "Before the first message only the prompt and tools use space.",
        demo: "ContextBreakdownFreshThread",
      },
      {
        key: "warning",
        label: "Near limit",
        note: "Past 85 percent of the window the total turns amber.",
        demo: "ContextBreakdownNearLimit",
      },
      {
        key: "overflow",
        label: "Over limit",
        note: "Usage passed the window, so headroom reads zero.",
        demo: "ContextBreakdownOverLimit",
      },
    ],
    wired: {
      load: () => import("../wired/context-breakdown"),
      demo: "WiredContextBreakdown",
    },
  }),
  element({
    slug: "conversation-search",
    load: () => import("./conversation-search"),
    looks: [
      { key: "default", label: "Default", demo: "ConversationSearchLive" },
    ],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "Nothing typed yet, so there are no hits or markers.",
        demo: "ConversationSearchEmpty",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "The query matches nothing in the conversation.",
        demo: "ConversationSearchNoMatches",
      },
      {
        key: "last-match",
        label: "Last match",
        note: "Stepped to the final hit, near the bottom of the conversation.",
        demo: "ConversationSearchLastMatch",
      },
      {
        key: "no-stepper",
        label: "No stepper",
        note: "Without a step handler the previous and next buttons are hidden.",
        demo: "ConversationSearchNoStepper",
      },
      {
        key: "long-content",
        label: "Many hits",
        note: "Many hits and a long excerpt around the active match.",
        demo: "ConversationSearchManyHits",
      },
    ],
    wired: {
      load: () => import("../wired/conversation-search"),
      demo: "WiredConversationSearch",
    },
  }),
  element({
    slug: "draft-restore",
    load: () => import("./draft-restore"),
    looks: [{ key: "default", label: "Default", demo: "DraftRestoreLive" }],
    states: [
      {
        key: "long-content",
        label: "Long draft",
        note: "A draft longer than the card truncates to one line.",
        demo: "DraftRestoreLongDraft",
      },
      {
        key: "multi-line",
        label: "Multi line",
        note: "A draft with line breaks collapses into a single preview line.",
        demo: "DraftRestoreMultiLine",
      },
    ],
    wired: {
      load: () => import("../wired/draft-restore"),
      demo: "WiredDraftRestore",
    },
  }),
  element({
    slug: "empty-state",
    load: () => import("./empty-state"),
    looks: [{ key: "default", label: "Default", demo: "EmptyStateLive" }],
    states: [
      {
        key: "no-suggestions",
        label: "No suggestions",
        note: "Only the greeting and composer, with no starter prompts.",
        demo: "EmptyStateNoSuggestions",
      },
      {
        key: "disabled",
        label: "Disabled",
        note: "Without a send handler the send button is disabled.",
        demo: "EmptyStateDisabled",
      },
      {
        key: "many-suggestions",
        label: "Many prompts",
        note: "Longer and more numerous suggestions wrap onto several rows.",
        demo: "EmptyStateManyPrompts",
      },
    ],
    wired: {
      load: () => import("../wired/empty-state"),
      demo: "WiredEmptyState",
    },
  }),
  element({
    slug: "launcher-bubble",
    load: () => import("./launcher-bubble"),
    looks: [{ key: "default", label: "Default", demo: "LauncherBubbleLive" }],
    states: [
      {
        key: "closed",
        label: "Closed",
        note: "Collapsed to the bubble with nothing unread.",
        demo: "LauncherBubbleClosed",
      },
      {
        key: "unread",
        label: "Unread",
        note: "Collapsed with a badge counting unread replies.",
        demo: "LauncherBubbleUnread",
      },
      {
        key: "open",
        label: "Open",
        note: "Expanded with starter prompts and a start button.",
        demo: "LauncherBubbleOpen",
      },
      {
        key: "no-prompts",
        label: "No prompts",
        note: "Expanded with only the greeting and the start button.",
        demo: "LauncherBubbleNoPrompts",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without handlers the prompts are static and the start button is gone.",
        demo: "LauncherBubbleReadOnly",
      },
    ],
    wired: {
      load: () => import("../wired/launcher-bubble"),
      demo: "WiredLauncherBubble",
    },
  }),
  element({
    slug: "mobile-composer",
    load: () => import("./mobile-composer"),
    looks: [{ key: "default", label: "Default", demo: "MobileComposerLive" }],
    states: [
      {
        key: "keyboard-open",
        label: "Focused",
        note: "Focused with the keyboard up, so the quick actions hide.",
        demo: "MobileComposerFocused",
      },
      {
        key: "typed",
        label: "Ready",
        note: "Text is entered, so the mic hides and send is enabled.",
        demo: "MobileComposerReady",
      },
      {
        key: "running",
        label: "Running",
        note: "A reply is generating, so the send button becomes stop.",
        demo: "MobileComposerRunning",
      },
      {
        key: "disabled",
        label: "Disabled",
        note: "Without handlers the attach button dims, quick actions stop responding, and the send button is gone.",
        demo: "MobileComposerDisabled",
      },
      {
        key: "long-content",
        label: "Long input",
        note: "Many quick actions scroll sideways and long text stays on one line.",
        demo: "MobileComposerLongInput",
      },
    ],
    wired: {
      load: () => import("../wired/mobile-composer"),
      demo: "WiredMobileComposer",
    },
  }),
  element({
    slug: "onboarding",
    load: () => import("./onboarding"),
    looks: [{ key: "default", label: "Default", demo: "OnboardingLive" }],
    states: [
      {
        key: "middle-step",
        label: "Middle step",
        note: "Partway through the tour, with the dots showing progress.",
        demo: "OnboardingMiddleStep",
      },
      {
        key: "last-step",
        label: "Last step",
        note: "On the final step the next button becomes Start.",
        demo: "OnboardingLastStep",
      },
      {
        key: "single-step",
        label: "Single step",
        note: "A one-step tour opens straight on Start.",
        demo: "OnboardingSingleStep",
      },
      {
        key: "long-content",
        label: "Long step",
        note: "A long body and example wrap inside the card.",
        demo: "OnboardingLongStep",
      },
    ],
    wired: {
      load: () => import("../wired/onboarding"),
      demo: "WiredOnboarding",
    },
  }),
  element({
    slug: "prompt-library",
    load: () => import("./prompt-library"),
    looks: [{ key: "default", label: "Default", demo: "PromptLibraryLive" }],
    states: [
      {
        key: "filtered",
        label: "Filtered",
        note: "A query narrows the list and previews the selected match.",
        demo: "PromptLibraryFiltered",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "No saved prompt matches the search.",
        demo: "PromptLibraryNoMatches",
      },
      {
        key: "no-selection",
        label: "No selection",
        note: "The selected prompt was filtered out, so no preview shows.",
        demo: "PromptLibraryNoSelection",
      },
      {
        key: "long-content",
        label: "Long prompt",
        note: "A long name truncates and a long body wraps with many variables.",
        demo: "PromptLibraryLongPrompt",
      },
    ],
    wired: {
      load: () => import("../wired/prompt-library"),
      demo: "WiredPromptLibrary",
    },
  }),
  element({
    slug: "scroll-anchor",
    load: () => import("./scroll-anchor"),
    looks: [{ key: "default", label: "Default", demo: "ScrollAnchorLive" }],
    states: [
      {
        key: "short",
        label: "Short thread",
        note: "Fewer messages than the viewport holds, so nothing scrolls.",
        demo: "ScrollAnchorShortThread",
      },
      {
        key: "long-content",
        label: "Long messages",
        note: "Messages taller than the viewport overflow under the top fade.",
        demo: "ScrollAnchorLongMessages",
      },
    ],
    wired: {
      load: () => import("../wired/scroll-anchor"),
      demo: "WiredScrollAnchor",
    },
  }),
  element({
    slug: "settings-panel",
    load: () => import("./settings-panel"),
    looks: [{ key: "default", label: "Default", demo: "SettingsPanelLive" }],
    states: [
      {
        key: "read-only",
        label: "Read only",
        note: "Without change handlers the model and switches are static.",
        demo: "SettingsPanelReadOnly",
      },
      {
        key: "empty",
        label: "Blank prompt",
        note: "No system prompt and every toggle off.",
        demo: "SettingsPanelBlankPrompt",
      },
      {
        key: "out-of-range",
        label: "Clamped",
        note: "A temperature above the range is clamped to 2.0.",
        demo: "SettingsPanelClamped",
      },
      {
        key: "long-content",
        label: "Long prompt",
        note: "A system prompt longer than three rows and long toggle text.",
        demo: "SettingsPanelLongPrompt",
      },
    ],
    wired: {
      load: () => import("../wired/settings-panel"),
      demo: "WiredSettingsPanel",
    },
  }),
  element({
    slug: "shared-conversation",
    load: () => import("./shared-conversation"),
    looks: [
      { key: "default", label: "Default", demo: "SharedConversationLive" },
    ],
    states: [
      {
        key: "empty",
        label: "Empty",
        note: "A shared link whose conversation has no messages.",
        demo: "SharedConversationEmpty",
      },
      {
        key: "single-turn",
        label: "No reply",
        note: "The link was shared before the assistant replied.",
        demo: "SharedConversationNoReply",
      },
      {
        key: "long-content",
        label: "Long thread",
        note: "A long title and several long turns inside the same width.",
        demo: "SharedConversationLongThread",
      },
    ],
    wired: {
      load: () => import("../wired/shared-conversation"),
      demo: "WiredSharedConversation",
    },
  }),
  element({
    slug: "thread-search",
    load: () => import("./thread-search"),
    looks: [{ key: "default", label: "Default", demo: "ThreadSearchLive" }],
    states: [
      {
        key: "filtered",
        label: "Filtered",
        note: "A query narrows the list to the threads that mention it.",
        demo: "ThreadSearchFiltered",
      },
      {
        key: "no-matches",
        label: "No matches",
        note: "The query matches no thread title or preview.",
        demo: "ThreadSearchNoMatches",
      },
      {
        key: "empty",
        label: "Empty",
        note: "The user has no threads yet.",
        demo: "ThreadSearchEmpty",
      },
      {
        key: "read-only",
        label: "Read only",
        note: "Without a select handler rows render as static options.",
        demo: "ThreadSearchReadOnly",
      },
      {
        key: "long-content",
        label: "Long titles",
        note: "Long titles and previews truncate to one line each.",
        demo: "ThreadSearchLongTitles",
      },
    ],
    wired: {
      load: () => import("../wired/thread-search"),
      demo: "WiredThreadSearch",
    },
  }),
];

export function getElementDemos(slug: string): ElementDemos | undefined {
  return ELEMENT_DEMO_ENTRIES.find((entry) => entry.slug === slug);
}

/** The element's looks as the catalog lists them, for an element with more than one. */
export function looksOf(slug: string): { key: string; label: string }[] {
  const looks = getElementDemos(slug)?.looks ?? [];
  if (looks.length < 2) throw new Error(`${slug} has no looks to list`);
  return looks.map(({ key, label }) => ({
    key,
    label,
  }));
}
