import { resource } from "@assistant-ui/tap";
import type { ClientOutput } from "@assistant-ui/store";
import type { MessagePartRuntime } from "../../runtime/api/message-part-runtime";
import { createValueAccessor } from "./createValueAccessor";
import { useSubscribable } from "./useSubscribable";

const useMessagePartClient = ({
  runtime,
}: {
  runtime: MessagePartRuntime;
}): ClientOutput<"part"> => {
  const state = useSubscribable(runtime);

  return {
    getState: createValueAccessor(state),
    addToolResult: (result) => runtime.addToolResult(result),
    resumeToolCall: (payload) => runtime.resumeToolCall(payload),
    respondToToolApproval: (response) =>
      runtime.respondToToolApproval(response),
    ...(runtime.unstable_recordInteraction && {
      unstable_recordInteraction: (input) =>
        runtime.unstable_recordInteraction!(input),
    }),
    __internal_getRuntime: () => runtime,
  };
};

export const MessagePartClient = resource(useMessagePartClient);
