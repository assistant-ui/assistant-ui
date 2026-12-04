import {
  getExternalStoreMessages,
  type AssistantRuntime,
  type ExportedMessageRepository,
  type MessageFormatAdapter,
  type MessageFormatItem,
  type MessageFormatRepository,
  type RespondToToolApprovalOptions,
  type ThreadMessage,
  type Unstable_ToolInteractionLog,
} from "@assistant-ui/core";
import {
  MessageRepository,
  withParentsFirst,
} from "@assistant-ui/core/internal";
import { restoreToolData } from "./toolHistoryCodec";

export const toExportedMessageRepository = <TMessage>(
  toThreadMessages: (messages: TMessage[]) => ThreadMessage[],
  messages: MessageFormatRepository<TMessage>,
): ExportedMessageRepository => {
  const converted = messages.messages.flatMap((m) => {
    const message = toThreadMessages([m.message])[0];
    if (!message) {
      console.warn("Skipping a stored message that could not be loaded.");
      return [];
    }
    return [{ ...m, message }];
  });
  const survivingIds = new Set<string>();
  const survivors = withParentsFirst(converted, () => false).filter(
    ({ parentId, message }) => {
      if (parentId && !survivingIds.has(parentId)) return false;
      survivingIds.add(message.id);
      return true;
    },
  );

  return {
    headId:
      messages.headId && survivingIds.has(messages.headId)
        ? messages.headId
        : null,
    messages: survivors,
  };
};

export const encodeContent = <TMessage>(
  storageFormatAdapter: MessageFormatAdapter<TMessage, any>,
  item: MessageFormatItem<TMessage>,
) => JSON.stringify(storageFormatAdapter.encode(item));

export const decodeFormattedHistory = <TMessage>(
  repo: MessageFormatRepository<TMessage>,
  storageFormatAdapter: MessageFormatAdapter<TMessage, any>,
  toThreadMessages: (messages: TMessage[]) => ThreadMessage[],
  persistedInnerMessages: Map<string, { source: TMessage; content: string }>,
  toolData: {
    artifacts: Map<string, unknown>;
    interactions: Map<string, Unstable_ToolInteractionLog>;
    approvalResponses: Map<string, RespondToToolApprovalOptions> | undefined;
    onRestored: () => void;
  },
) => {
  const restoredRepo = {
    ...repo,
    messages: repo.messages.map((item) => ({
      ...item,
      message: restoreToolData(
        item.message,
        toolData.artifacts,
        toolData.interactions,
        toolData.approvalResponses,
      ),
    })),
  };
  toolData.onRestored();
  for (const [index, item] of repo.messages.entries()) {
    persistedInnerMessages.set(storageFormatAdapter.getId(item.message), {
      source: restoredRepo.messages[index]!.message,
      content: encodeContent(storageFormatAdapter, item),
    });
  }
  return toExportedMessageRepository(toThreadMessages, restoredRepo);
};

export const applyImportedHistory = <TMessage>(
  thread: AssistantRuntime["thread"],
  repo: ExportedMessageRepository,
) => {
  thread.import(repo);
  const tempRepo = new MessageRepository();
  tempRepo.import(repo);
  return tempRepo.getMessages().flatMap(getExternalStoreMessages<TMessage>);
};
