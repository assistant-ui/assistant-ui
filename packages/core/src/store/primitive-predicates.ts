import type {
  ReadonlyJSONArray,
  ReadonlyJSONObject,
} from "assistant-stream/utils";
import type { AssistantClient, AssistantState } from "@assistant-ui/store";

/**
 * Primitive behavior shared by every binding's primitive layer. Each binding
 * consumes these helpers so a primitive's behavior cannot drift between
 * frameworks.
 */
export const attachmentThumbLabel = (s: AssistantState): string => {
  const name = s.attachment.name;
  const dot = name.lastIndexOf(".");
  if (dot > 0 && dot < name.length - 1) {
    return `.${name.slice(dot + 1)}`;
  }
  return s.attachment.type;
};

export const composerAddAttachmentDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled || !s.composer.isEditing;

export const composerSendDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled ||
  !s.composer.canSend ||
  (s.thread.isRunning &&
    !s.thread.capabilities.queue &&
    s.thread.voice === undefined);

export const composerResumeDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled ||
  s.thread.isRunning ||
  s.thread.voice !== undefined ||
  !s.thread.canResume ||
  s.composer.type !== "thread" ||
  !s.composer.isEmpty;

export const composerCancelDisabled = (s: AssistantState): boolean =>
  !s.composer.canCancel;

export const composerInputDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled || s.composer.dictation?.inputDisabled === true;

export const HideAndFloatStatus = {
  Hidden: "hidden",
  Floating: "floating",
  Normal: "normal",
} as const;
export type HideAndFloatStatus =
  (typeof HideAndFloatStatus)[keyof typeof HideAndFloatStatus];

type ActionBarFloatOptions = {
  hideWhenRunning?: boolean | undefined;
  autohide?: "always" | "not-last" | "never" | undefined;
  autohideFloat?: "always" | "single-branch" | "never" | undefined;
  forceVisible?: boolean | undefined;
};

export const actionBarFloatStatus = (
  s: AssistantState,
  {
    hideWhenRunning,
    autohide,
    autohideFloat,
    forceVisible,
  }: ActionBarFloatOptions,
): HideAndFloatStatus => {
  if (hideWhenRunning && s.thread.runState === "in-progress")
    return HideAndFloatStatus.Hidden;

  const autohideEnabled =
    autohide === "always" || (autohide === "not-last" && !s.message.isLast);
  if (!autohideEnabled) return HideAndFloatStatus.Normal;
  if (!forceVisible && !s.message.isHovering) return HideAndFloatStatus.Hidden;
  if (
    autohideFloat === "always" ||
    (autohideFloat === "single-branch" && s.message.branchCount <= 1)
  )
    return HideAndFloatStatus.Floating;
  return HideAndFloatStatus.Normal;
};

export const actionBarEditDisabled = (s: AssistantState): boolean =>
  s.composer.isEditing ||
  s.optional.message?.submission !== undefined ||
  s.optional.thread?.isDisabled === true ||
  s.optional.thread?.voice !== undefined ||
  s.optional.thread?.capabilities.edit === false;

export const actionBarReloadDisabled = (s: AssistantState): boolean =>
  s.thread.isRunning ||
  s.thread.isDisabled ||
  s.thread.voice !== undefined ||
  s.message.role !== "assistant" ||
  !s.thread.capabilities.reload;

/** Refresh re-reads the last message's reply while another tab or session is still writing it. */
export const actionBarRefreshRunDisabled = (s: AssistantState): boolean =>
  s.thread.isRunning ||
  s.thread.runState !== "in-progress" ||
  !s.message.isLast;

/** Thread-level Resume answers the last user message again once its run was interrupted. */
export const threadResumeDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled ||
  s.thread.voice !== undefined ||
  !s.thread.capabilities.reload ||
  s.thread.messages.at(-1)?.role !== "user" ||
  s.thread.runState !== "interrupted";

/** Message-level Resume, kept for empty stale replies; a thread whose last message is the user's resumes with `threadResumeDisabled`. */
export const actionBarResumeDisabled = (s: AssistantState): boolean =>
  s.thread.isDisabled ||
  s.thread.voice !== undefined ||
  s.message.role !== "assistant" ||
  !s.message.isLast ||
  !s.thread.capabilities.reload ||
  s.thread.runState !== "interrupted";

const messageHasSettledText = (s: AssistantState): boolean =>
  (s.message.role !== "assistant" || s.message.status?.type !== "running") &&
  s.message.parts.some((part) => part.type === "text" && part.text.length > 0);

export const actionBarCopyDisabled = (s: AssistantState): boolean =>
  !messageHasSettledText(s);

export const actionBarSpeakDisabled = (s: AssistantState): boolean =>
  s.optional.thread?.capabilities.speech !== true || !messageHasSettledText(s);

export const branchPickerPreviousDisabled = (s: AssistantState): boolean =>
  s.message.branchNumber <= 1 ||
  !s.thread.capabilities.switchToBranch ||
  (s.thread.isRunning && !s.thread.capabilities.switchBranchDuringRun);

export const branchPickerNextDisabled = (s: AssistantState): boolean =>
  s.message.branchNumber >= s.message.branchCount ||
  !s.thread.capabilities.switchToBranch ||
  (s.thread.isRunning && !s.thread.capabilities.switchBranchDuringRun);

export const suggestionSendMode = (
  thread: AssistantState["thread"],
): "now" | "queued" | "blocked" => {
  if (thread.isSendDisabled) return "blocked";
  if (thread.voice !== undefined)
    return thread.voice.canSendText ? "now" : "blocked";
  if (!thread.isRunning) return "now";
  return thread.capabilities.queue ? "queued" : "blocked";
};

type TriggerSuggestionOptions = {
  prompt: string;
  custom?: Record<string, unknown> | undefined;
  send?: boolean | undefined;
  clearComposer?: boolean | undefined;
};

export const triggerSuggestion = (
  aui: AssistantClient,
  options: TriggerSuggestionOptions,
): void => {
  const { prompt, custom, send = false, clearComposer = true } = options;
  // Suggestions feed the thread's composer. Inside a message (follow-up
  // suggestions), the nearest composer is that message's edit composer,
  // which does not exist unless the message is being edited.
  const composer = aui.thread.composer();
  if (send) {
    const mode = suggestionSendMode(aui.thread.getState());
    if (mode === "blocked") return;

    aui.thread.append({
      content: [{ type: "text", text: prompt }],
      runConfig: composer.getState().runConfig,
      ...(custom !== undefined && { metadata: { custom } }),
    });
    // A queued send must not clear the draft the user is still composing.
    if (clearComposer && mode === "now") {
      composer.setText("");
    }
  } else if (clearComposer) {
    composer.setText(prompt);
  } else {
    const currentText = composer.getState().text;
    composer.setText(
      [currentText, prompt].filter((part) => part.trim()).join(" "),
    );
  }
};

export const suggestionTriggerDisabled = (
  s: AssistantState,
  send: boolean,
): boolean =>
  s.thread.isDisabled || (send && suggestionSendMode(s.thread) === "blocked");

export const messageErrorText = (
  s: AssistantState,
):
  | string
  | number
  | boolean
  | ReadonlyJSONObject
  | ReadonlyJSONArray
  | undefined => {
  if (
    s.message.status?.type !== "incomplete" ||
    s.message.status.reason !== "error"
  ) {
    return undefined;
  }
  const error = s.message.status.error;
  if (typeof error === "string") return error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return error ?? "An error occurred";
};

export const threadListLoadMoreDisabled = (s: AssistantState): boolean =>
  !s.threads.hasMore || s.threads.isLoading || s.threads.isLoadingMore;

export const threadListItemUnarchiveDisabled = (s: AssistantState): boolean =>
  !s.threads.canUnarchive;
