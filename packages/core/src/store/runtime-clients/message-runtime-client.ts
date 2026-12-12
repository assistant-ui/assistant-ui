import { useEffect, useMemo, useRef, useState } from "react";
import { useResource, withKey, resource } from "@assistant-ui/tap";
import type { ClientOutput } from "@assistant-ui/store";
import {
  useAssistantEmit,
  useClientLookup,
  useClientResource,
} from "@assistant-ui/store/client";
import { useAttachmentLookup } from "../useAttachmentLookup";
import type { MessageRuntime } from "../../runtime/api/message-runtime";
import { useSubscribable } from "./useSubscribable";
import { createValueAccessor } from "./createValueAccessor";
import { liveRef } from "./liveRef";
import { ComposerClient } from "./composer-runtime-client";
import { MessagePartClient } from "./message-part-runtime-client";
import { getMessageRunState } from "../../runtime/utils/run-state";
import type { MessageState } from "../scopes/message";
import { AttachmentRuntimeClient } from "./attachment-runtime-client";
import { getMessagePartKeys } from "../../utils/getMessagePartKeys";

const useMessageAttachmentClientByIndex = ({
  runtime,
  index,
}: {
  runtime: MessageRuntime;
  index: number;
}) => {
  const attachmentRuntime = useMemo(
    () => runtime.getAttachmentByIndex(index),
    [runtime, index],
  );
  return useResource(AttachmentRuntimeClient({ runtime: attachmentRuntime }));
};

const MessageAttachmentClientByIndex = resource(
  useMessageAttachmentClientByIndex,
);

const useMessagePartByIndex = ({
  runtime,
  index,
}: {
  runtime: MessageRuntime;
  index: number;
}) => {
  const partRuntime = useMemo(
    () => runtime.getMessagePartByIndex(index),
    [runtime, index],
  );
  return useResource(MessagePartClient({ runtime: partRuntime }));
};

const MessagePartByIndex = resource(useMessagePartByIndex);

const createPartAccessor =
  (
    content: MessageState["content"],
    parts: ReturnType<typeof useClientLookup<ClientOutput<"part">>>,
  ): ClientOutput<"message">["part"] =>
  (selector) => {
    if ("index" in selector) {
      return parts.get({ index: selector.index });
    }
    const index = content.findIndex(
      (part) =>
        part.type === "tool-call" && part.toolCallId === selector.toolCallId,
    );
    return parts.get({ index });
  };

const useMessageClient = ({
  runtime,
  threadIdRef,
  threadId,
  isLast,
}: {
  runtime: MessageRuntime;
  threadIdRef: { current: string };
  threadId: string;
  /** False when the thread renders a message the runtime does not hold after this one. */
  isLast?: false | undefined;
}): ClientOutput<"message"> => {
  const runtimeState = useSubscribable(runtime);
  const emit = useAssistantEmit();

  const [isCopiedState, setIsCopied] = useState(false);
  const [isHoveringState, setIsHovering] = useState(false);

  const messageIdRef = useMemo(
    () => liveRef(() => runtime.getState().id),
    [runtime],
  );
  const { status, id: messageId } = runtimeState;
  const previousStatus = useRef(status);
  const emitMessageEvent = (
    event:
      | "message.reload"
      | "message.speak"
      | "message.branchSwitched"
      | "message.copied",
  ) => {
    emit(event, { threadId, messageId: runtime.getState().id });
  };

  useEffect(() => {
    const previous = previousStatus.current;
    previousStatus.current = status;
    if (
      status?.type === "incomplete" &&
      status.reason === "error" &&
      (previous?.type !== "incomplete" || previous.reason !== "error")
    ) {
      emit("message.error", {
        threadId,
        messageId,
        reason: "error",
      });
    }
  }, [status, messageId, emit, threadId]);

  const composer = useClientResource(
    ComposerClient({
      runtime: runtime.composer,
      threadIdRef,
      messageIdRef,
    }),
  );
  const parts = useClientLookup(
    getMessagePartKeys(runtimeState.content).map((key, idx) =>
      withKey(key, MessagePartByIndex({ runtime, index: idx }), [runtime, idx]),
    ),
  );

  const attachments = useAttachmentLookup(
    runtimeState.attachments ?? [],
    (key, _attachment, index) =>
      withKey(key, MessageAttachmentClientByIndex({ runtime, index }), [
        runtime,
        index,
      ]),
  );

  const state = useMemo<MessageState>(() => {
    return {
      ...(runtimeState as MessageState),
      ...(isLast === false ? { isLast } : {}),
      runState: getMessageRunState(runtimeState as MessageState),

      parts: parts.state,
      composer: composer.state,

      isCopied: isCopiedState,
      isHovering: isHoveringState,
    };
  }, [
    runtimeState,
    isLast,
    parts.state,
    composer.state,
    isCopiedState,
    isHoveringState,
  ]);

  return {
    getState: createValueAccessor(state),

    composer: createValueAccessor(composer.methods),

    delete: () => runtime.delete(),
    reload: (config) => {
      emitMessageEvent("message.reload");
      return runtime.reload(config);
    },
    speak: () => {
      emitMessageEvent("message.speak");
      return runtime.speak();
    },
    stopSpeaking: () => runtime.stopSpeaking(),
    submitFeedback: (feedback) => runtime.submitFeedback(feedback),
    switchToBranch: (options) => {
      emitMessageEvent("message.branchSwitched");
      return runtime.switchToBranch(options);
    },
    getCopyText: () => runtime.unstable_getCopyText(),
    part: createPartAccessor(runtimeState.content, parts),

    attachment: attachments.get,

    setIsCopied: (value) => {
      if (value) {
        emitMessageEvent("message.copied");
      }
      setIsCopied(value);
    },
    setIsHovering,

    __internal_getRuntime: () => runtime,
  };
};

export const MessageClient = resource(useMessageClient);
