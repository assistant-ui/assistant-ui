import { isJSONValueEqual } from "../../utils/json/is-json-equal";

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

type ReviewedCall = {
  readonly id: string;
  readonly name: string;
  readonly args: unknown;
};

export type ToolApprovalBinding = {
  readonly key: unknown;
  readonly messageId: string | number;
  readonly calls: readonly ReviewedCall[];
};

export const matchPendingToolApproval = <
  TMessage,
  TCall extends ReviewedCall,
  TGate extends { readonly toolCallId: string },
>(
  interrupts:
    | readonly { id?: string | undefined; value?: unknown }[]
    | undefined,
  previous: ToolApprovalBinding | null,
  messages: readonly TMessage[],
  getMessage: (
    message: TMessage,
  ) =>
    | { messageId: string | undefined; toolCalls: readonly TCall[] }
    | { toolCallId: string }
    | undefined,
  getGates: (value: unknown, calls: readonly TCall[]) => readonly TGate[],
) => {
  const bound =
    previous &&
    interrupts?.some(
      (interrupt) => (interrupt.id || interrupt) === previous.key,
    )
      ? previous
      : null;
  const empty = {
    binding: bound,
    message: undefined,
    gates: [] as readonly TGate[],
  };
  const interrupt = interrupts?.length === 1 ? interrupts[0] : undefined;
  if (!interrupt) return empty;

  // A result belongs to the nearest preceding call, even outside the bound message.
  const answered = new Set<string>();
  let match:
    | {
        message: TMessage;
        gates: readonly TGate[];
        binding: ToolApprovalBinding;
      }
    | undefined;
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]!;
    const part = getMessage(message);
    if (!part) continue;
    if ("toolCallId" in part) {
      answered.add(part.toolCallId);
      continue;
    }
    const open = part.toolCalls.filter(
      (call) => call && !answered.has(call.id),
    );
    for (const call of part.toolCalls) {
      if (call) answered.delete(call.id);
    }
    if (
      typeof bound?.messageId === "string" &&
      bound.messageId !== part.messageId
    )
      continue;
    if (!open.length) continue;
    const gates = getGates(interrupt.value, open);
    if (!gates.length) continue;
    const calls = gates.map((gate) =>
      open.find((call) => call.id === gate.toolCallId)!,
    );
    if (
      bound &&
      (calls.length !== bound.calls.length ||
        calls.some((call, index) => call.id !== bound.calls[index]!.id))
    )
      continue;
    // Local message ids change on replay. Count earlier occurrences of this call instead.
    let messageId: string | number;
    if (part.messageId && typeof bound?.messageId !== "number") {
      messageId = part.messageId;
    } else {
      let occurrence = 0;
      for (let j = 0; j < i; j++) {
        const earlier = getMessage(messages[j]!);
        if (
          earlier &&
          "toolCalls" in earlier &&
          earlier.toolCalls.some((call) => call?.id === gates[0]!.toolCallId)
        )
          occurrence++;
      }
      messageId = occurrence;
      if (bound && bound.messageId !== messageId) continue;
    }
    if (match) return empty;
    const unchanged =
      bound &&
      calls.every((call, index) => {
        const original = bound.calls[index]!;
        return (
          call.name === original.name &&
          isJSONValueEqual(call.args, original.args)
        );
      });
    const binding = unchanged
      ? bound
      : {
          key: interrupt.id || interrupt,
          messageId,
          calls: calls.map(({ id, name, args }) => ({
            id,
            name,
            args: JSON.parse(JSON.stringify(args)) as unknown,
          })),
        };
    match = { message, gates, binding };
  }
  return match ?? empty;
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
