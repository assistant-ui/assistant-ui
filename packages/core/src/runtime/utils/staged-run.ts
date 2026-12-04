export const collectStagedRunMessages = <
  TMessage extends { id?: string | undefined },
  TRunConfig,
>(
  messages: readonly TMessage[],
  parentId: string | null,
  getEntry: (
    id: string,
  ) => { message: TMessage; runConfig: TRunConfig } | undefined,
  getUnstagedMessage?: (id: string, message: TMessage) => TMessage | undefined,
) => {
  const parent = parentId ? getEntry(parentId) : undefined;
  if (!parent) return null;

  const staged: TMessage[] = [];
  for (const message of messages) {
    if (message.id) {
      const admitted =
        getEntry(message.id)?.message ??
        getUnstagedMessage?.(message.id, message);
      if (admitted) staged.push(admitted);
    }
    if (message.id === parentId) break;
  }
  return { messages: staged, runConfig: parent.runConfig };
};
