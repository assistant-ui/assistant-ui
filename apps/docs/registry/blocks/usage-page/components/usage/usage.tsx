"use client";

import { ContextBreakdown } from "@/components/assistant-ui/elements/context-breakdown";
import { CostMeter } from "@/components/assistant-ui/elements/cost-meter";
import { findModel } from "@/registry/blocks/full-chat/lib/models";
import { useSettings } from "@/registry/blocks/full-chat/lib/settings";
import { costOf, dollars, useUsage, type ReplyUsage } from "../../lib/usage";
import { PageHeader } from "@/registry/blocks/full-chat/components/chat/page-header";

export type UsageSample = Omit<ReplyUsage, "last">;

/** What this visit cost by model, and how full the current chat's context is. */
export function Usage({
  mainThreadId,
  chars = 0,
  tools = 0,
  files = 0,
  sample,
}: {
  /** The open chat, whose latest reply is the run cost. */
  mainThreadId?: string;
  /** Characters of text and reasoning in the open chat, attachments included. */
  chars?: number;
  /** Characters of tool arguments and results in the open chat. */
  tools?: number;
  /** Characters of attached files in the open chat. */
  files?: number;
  /** Replies to show while none has been recorded this visit. */
  sample?: readonly UsageSample[];
}) {
  const recorded = Object.values(useUsage());
  const { systemPrompt, model, models } = useSettings();

  const entries: readonly UsageSample[] =
    recorded.length === 0 && sample ? sample : recorded;
  const session = entries.reduce((sum, entry) => sum + costOf(entry), 0);
  const last = entries
    .filter((entry) => entry.threadId === mainThreadId)
    .sort((a, b) => b.at - a.at)[0];
  const byModel = [...new Set(entries.map((item) => item.model))]
    .map((id) => {
      const entry = findModel(id, models);
      const mine = entries.filter((item) => item.model === id);
      const input = mine.reduce((sum, item) => sum + item.inputTokens, 0);
      const output = mine.reduce((sum, item) => sum + item.outputTokens, 0);
      const cost = mine.reduce((sum, item) => sum + costOf(item), 0);
      return {
        model: entry.name,
        inputTokens: input,
        outputTokens: output,
        cost,
        used: mine.length,
      };
    })
    .filter((line) => line.used > 0);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Usage"
        description="What this visit cost, by model and for the latest reply, and how full the open chat is."
      />
      <div className="flex flex-col gap-3">
        <CostMeter
          className="max-w-none"
          runCost={last ? dollars(costOf(last)) : "$0.00"}
          sessionCost={dollars(session)}
          lines={byModel.map((line) => ({
            model: line.model,
            inputTokens: line.inputTokens,
            outputTokens: line.outputTokens,
            cost: dollars(line.cost),
            share: session === 0 ? 0 : line.cost / session,
          }))}
        />
        <ContextBreakdown
          className="max-w-none"
          limit={findModel(model, models).contextWindow ?? 128_000}
          segments={[
            {
              label: "System prompt",
              tokens: Math.round((900 + systemPrompt.length) / 4),
              tint: "bg-foreground/45",
            },
            { label: "Tools", tokens: 5800, tint: "bg-foreground/25" },
            {
              label: "Files",
              tokens: Math.round(files / 4),
              tint: "bg-blue-500/60 dark:bg-blue-400/60",
            },
            {
              label: "Conversation",
              tokens: Math.round((chars - files + tools) / 4),
              tint: "bg-blue-500 dark:bg-blue-400",
            },
          ]}
        />
      </div>
    </div>
  );
}
