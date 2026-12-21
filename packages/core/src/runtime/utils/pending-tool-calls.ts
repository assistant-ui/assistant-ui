type PendingToolCallMessage<TToolCall> =
  | { toolCalls: readonly TToolCall[] }
  | { toolCallId: string }
  | undefined;

export const scanPendingToolCalls = <TMessage, TToolCall>(
  messages: readonly TMessage[],
  getMessage: (message: TMessage) => PendingToolCallMessage<TToolCall>,
  getToolCallId: (toolCall: TToolCall) => string,
): TToolCall[] => {
  const pending = new Map<string, TToolCall>();
  for (const message of messages) {
    const value = getMessage(message);
    if (!value) continue;
    if ("toolCalls" in value) {
      for (const toolCall of value.toolCalls) {
        pending.set(getToolCallId(toolCall), toolCall);
      }
    } else {
      pending.delete(value.toolCallId);
    }
  }
  return [...pending.values()];
};

export type ToolApprovalBinding = {
  readonly key: unknown;
  readonly messageId: string | undefined;
  readonly toolCallIds: readonly string[];
};

export const matchPendingToolApproval = <
  TMessage extends { readonly id?: string | undefined },
  TCall extends { readonly id: string },
  TGate extends { readonly toolCallId: string },
>(
  key: unknown,
  previous: ToolApprovalBinding | null,
  messages: readonly TMessage[],
  pendingCalls: readonly TCall[],
  getCalls: (message: TMessage) => readonly TCall[] | undefined,
  getGates: (calls: readonly TCall[]) => readonly TGate[],
) => {
  const bound = previous?.key === key ? previous : null;
  const empty = {
    binding: bound,
    message: undefined,
    gates: [] as readonly TGate[],
  };
  const pending = new Set(pendingCalls);
  let match: { message: TMessage; gates: readonly TGate[] } | undefined;
  for (const message of messages) {
    if (bound && bound.messageId !== message.id) continue;
    const calls = getCalls(message);
    if (!calls?.length) continue;
    const open = calls.filter((call) => pending.has(call));
    if (!open.length) continue;
    // The pending scan collapses repeated ids. A decision must still identify one call.
    const gates = getGates(open);
    if (
      !gates.length ||
      gates.some(
        (gate) =>
          calls.filter((call) => call?.id === gate.toolCallId).length !== 1,
      )
    )
      continue;
    if (
      bound &&
      (gates.length !== bound.toolCallIds.length ||
        gates.some((gate, i) => gate.toolCallId !== bound.toolCallIds[i]))
    )
      continue;
    if (match) return empty;
    match = { message, gates };
  }
  if (!match) return empty;
  const binding = bound ?? {
    key,
    messageId: match.message.id,
    toolCallIds: match.gates.map((gate) => gate.toolCallId),
  };
  return { ...match, binding };
};

export const createToolCallCancellationStub = (toolCall: {
  readonly id: string;
  readonly name: string;
}) => ({
  type: "tool" as const,
  name: toolCall.name,
  tool_call_id: toolCall.id,
  content: JSON.stringify({ cancelled: true }),
  status: "error" as const,
});

export const takeCompleteToolResultBatch = <T>(
  buffer: Map<string, T>,
  orderedIds: readonly string[],
): T[] | null => {
  if (!orderedIds.every((id) => buffer.has(id))) return null;
  const batch = orderedIds.map((id) => buffer.get(id)!);
  for (const id of orderedIds) buffer.delete(id);
  return batch;
};
