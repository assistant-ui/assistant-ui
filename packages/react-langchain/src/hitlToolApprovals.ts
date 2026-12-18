import type {
  RespondToToolApprovalOptions,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import { isJSONValueEqual, isRecord } from "@assistant-ui/core/internal";

type ToolApproval = NonNullable<ToolCallMessagePart["approval"]>;

/** A tool call that a LangChain human-in-the-loop interrupt holds for review. */
export type HitlToolApprovalGate = {
  readonly toolCallId: string;
  readonly description: string | undefined;
};

/** A reviewer's answer to one gate, held until every gate in the interrupt has one. */
export type HitlToolApprovalDecision = {
  readonly approved: boolean;
  readonly reason?: string;
};

/** The resume value `humanInTheLoopMiddleware` reads: one decision per action request, in order. */
export type HitlResponse = {
  readonly decisions: readonly (
    | { readonly type: "approve" }
    | { readonly type: "reject"; readonly message?: string }
  )[];
};

const EMPTY_GATES: readonly HitlToolApprovalGate[] = [];
const EMPTY_APPROVALS: ReadonlyMap<string, ToolApproval> = new Map();

const readField = (
  record: Record<string, unknown>,
  camel: string,
  snake: string,
) => record[camel] ?? record[snake];

/**
 * Reads the batched request `humanInTheLoopMiddleware` raises
 * (`{ actionRequests, reviewConfigs }`, snake_case from Python servers) and
 * binds each action request to the tool call it reviews. The request carries
 * no tool call id, so each one binds to the next call of the gated AI message
 * with the same name and arguments, which is the order the middleware lists
 * them in. A decision reaches its call by id alone, so a call whose id another
 * call of the message also carries does not bind. The middleware resumes only
 * with a decision for every request, so a request that cannot bind, or whose
 * review config does not allow both `approve` and `reject`, leaves the whole
 * interrupt to the interrupt hooks.
 */
export const getHitlToolApprovalGates = (
  interruptValue: unknown,
  toolCalls: readonly unknown[] | undefined,
): readonly HitlToolApprovalGate[] => {
  if (!isRecord(interruptValue) || !toolCalls?.length) return EMPTY_GATES;
  const requests = readField(
    interruptValue,
    "actionRequests",
    "action_requests",
  );
  const configs = readField(interruptValue, "reviewConfigs", "review_configs");
  if (!Array.isArray(requests) || requests.length === 0) return EMPTY_GATES;
  if (!Array.isArray(configs)) return EMPTY_GATES;

  const gates: HitlToolApprovalGate[] = [];
  let nextCall = 0;
  for (const request of requests) {
    if (!isRecord(request)) return EMPTY_GATES;
    const name = readField(request, "name", "action_name");
    if (typeof name !== "string") return EMPTY_GATES;
    const config = configs.find(
      (candidate) =>
        isRecord(candidate) &&
        readField(candidate, "actionName", "action_name") === name,
    ) as Record<string, unknown> | undefined;
    const allowed =
      config && readField(config, "allowedDecisions", "allowed_decisions");
    if (
      !Array.isArray(allowed) ||
      !allowed.includes("approve") ||
      !allowed.includes("reject")
    )
      return EMPTY_GATES;

    const index = toolCalls.findIndex(
      (call, callIndex) =>
        callIndex >= nextCall &&
        isRecord(call) &&
        typeof call.id === "string" &&
        call.id !== "" &&
        call.name === name &&
        isJSONValueEqual(call.args, request.args),
    );
    if (index === -1) return EMPTY_GATES;
    nextCall = index + 1;
    const toolCallId = (toolCalls[index] as { id: string }).id;
    if (
      toolCalls.some(
        (call, callIndex) =>
          callIndex !== index && isRecord(call) && call.id === toolCallId,
      )
    )
      return EMPTY_GATES;
    const description = request.description;
    gates.push({
      toolCallId,
      description:
        typeof description === "string" && description !== ""
          ? description
          : undefined,
    });
  }
  return gates;
};

/** The `approval` each gated tool-call part carries, keyed by tool call id. */
export const projectHitlToolApprovals = (
  gates: readonly HitlToolApprovalGate[],
  decisions: ReadonlyMap<string, HitlToolApprovalDecision>,
): ReadonlyMap<string, ToolApproval> => {
  if (gates.length === 0) return EMPTY_APPROVALS;
  return new Map(
    gates.map(({ toolCallId, description }) => {
      const decision = decisions.get(toolCallId);
      return [
        toolCallId,
        {
          id: toolCallId,
          ...(description !== undefined && { prompt: description }),
          ...(decision !== undefined && { approved: decision.approved }),
          ...(decision?.reason !== undefined && { reason: decision.reason }),
        },
      ];
    }),
  );
};

/**
 * Records a decision on an open gate. Once every gate has one, also returns
 * the resume value: approve maps to `approve`, deny to `reject` with the
 * reason as the message the model sees.
 */
export const decideHitlToolApproval = (
  gates: readonly HitlToolApprovalGate[],
  decisions: ReadonlyMap<string, HitlToolApprovalDecision>,
  { approvalId, approved, reason }: RespondToToolApprovalOptions,
): {
  decisions: ReadonlyMap<string, HitlToolApprovalDecision>;
  response: HitlResponse | undefined;
} => {
  if (
    !gates.some((gate) => gate.toolCallId === approvalId) ||
    decisions.has(approvalId)
  )
    throw new Error(
      `No open human-in-the-loop approval has id "${approvalId}"; answer an approval on the interrupt that is pending now.`,
    );

  const next = new Map(decisions).set(approvalId, {
    approved,
    ...(reason !== undefined && { reason }),
  });
  if (gates.some((gate) => !next.has(gate.toolCallId)))
    return { decisions: next, response: undefined };
  return {
    decisions: next,
    response: {
      decisions: gates.map(({ toolCallId }) => {
        const decision = next.get(toolCallId)!;
        return decision.approved
          ? { type: "approve" as const }
          : {
              type: "reject" as const,
              ...(decision.reason !== undefined && {
                message: decision.reason,
              }),
            };
      }),
    },
  };
};
