import { ExportedMessageRepository } from "@assistant-ui/core";
import type { AcpThreadState } from "./acpThreadState";

export function projectAcpThreadRepository(
  state: Pick<AcpThreadState, "messageOrder" | "messagesById" | "headId">,
): ExportedMessageRepository {
  return ExportedMessageRepository.fromBranchableArray(
    state.messageOrder.flatMap((id) => {
      const message = state.messagesById[id];
      return message ? [{ message, parentId: message.parentId }] : [];
    }),
    { headId: state.headId },
  );
}
