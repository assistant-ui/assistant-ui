import { findModel } from "@/registry/blocks/full-chat/lib/models";
import { settings } from "@/registry/blocks/full-chat/lib/settings";
import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

export interface ReplyUsage {
  model: string;
  threadId: string;
  inputTokens: number;
  outputTokens: number;
  at: number;
  /** The last run's numbers, so a reply that runs again after a tool answer adds up. */
  last: { inputTokens: number; outputTokens: number };
}

/** Token use of every reply this visit, by message id. */
const replies = createStore<Readonly<Record<string, ReplyUsage>>>({});

export function recordUsage(
  messageId: string,
  usage: Pick<
    ReplyUsage,
    "model" | "threadId" | "inputTokens" | "outputTokens"
  >,
) {
  replies.set((all) => {
    const current = all[messageId];
    if (
      current &&
      current.last.inputTokens === usage.inputTokens &&
      current.last.outputTokens === usage.outputTokens
    )
      return all;
    const run = {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    };
    return {
      ...all,
      [messageId]: {
        ...usage,
        inputTokens: (current?.inputTokens ?? 0) + run.inputTokens,
        outputTokens: (current?.outputTokens ?? 0) + run.outputTokens,
        at: Date.now(),
        last: run,
      },
    };
  });
}

export function costOf(
  usage: Pick<ReplyUsage, "model" | "inputTokens" | "outputTokens">,
) {
  const model = findModel(usage.model, settings.get().models);
  return (
    (usage.inputTokens * (model.inputPerMillion ?? 0) +
      usage.outputTokens * (model.outputPerMillion ?? 0)) /
    1_000_000
  );
}

export const dollars = (amount: number) =>
  amount === 0
    ? "$0.00"
    : amount < 0.01
      ? `$${amount.toFixed(4)}`
      : `$${amount.toFixed(2)}`;

export const useUsage = () => useStore(replies);

export function useSessionCost() {
  const all = useStore(replies);
  return dollars(
    Object.values(all).reduce((sum, entry) => sum + costOf(entry), 0),
  );
}
