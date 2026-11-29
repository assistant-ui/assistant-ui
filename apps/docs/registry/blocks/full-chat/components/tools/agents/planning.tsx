"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import { useState } from "react";
import { AgentPlan } from "@/components/assistant-ui/elements/agent-plan";
import { SubagentList } from "@/components/assistant-ui/elements/subagent-list";
import {
  TodoList,
  type TodoItem,
} from "@/components/assistant-ui/elements/todo-list";
import type {
  PlanInput,
  SubagentsInput,
  SubagentsOutput,
  TodosInput,
} from "../../../lib/tools/agents";
import { Pending, useNow } from "./shared";

export const ShowPlan: ToolCallMessagePartComponent<PlanInput> = ({ args }) => {
  const steps = (args?.steps ?? []).flatMap((step) =>
    step?.label ? [{ label: step.label, description: step.description }] : [],
  );
  if (steps.length === 0) return <Pending label="Planning" />;
  return (
    <AgentPlan
      title={args.title ?? "Plan"}
      steps={steps}
      activeIndex={args.completed ?? 0}
    />
  );
};

export const UpdateTodos: ToolCallMessagePartComponent<TodosInput> = ({
  args,
}) => {
  const items: TodoItem[] = (args?.items ?? []).flatMap((item, index) =>
    item?.text
      ? [
          {
            id: item.id ?? String(index),
            text: item.text,
            status: item.status ?? "pending",
            description: item.note,
            reason: item.note,
          },
        ]
      : [],
  );
  if (items.length === 0) return <Pending label="Listing the work" />;
  return (
    <TodoList
      title={args.title ?? "Todos"}
      description={args.description}
      revision={args.revision}
      items={items}
    />
  );
};

/** When each helper finishes while the call runs, so they land one by one. */
const finishAt = (index: number) => 1800 + index * 800;

export const RunSubagents: ToolCallMessagePartComponent<
  SubagentsInput,
  SubagentsOutput
> = ({ args, result, status }) => {
  const agents = (args?.agents ?? []).flatMap((agent) =>
    agent?.name ? [{ name: agent.name, model: agent.model ?? "" }] : [],
  );
  const running = result === undefined && status.type === "running";
  const [startedAt] = useState(() => Date.now());
  const now = useNow(running);
  if (agents.length === 0) return <Pending label="Starting helpers" />;

  const finished = result !== undefined || !running;
  const elapsed = now - startedAt;
  const progress = agents.map((_, index) =>
    finished ? 100 : Math.min(100, (elapsed / finishAt(index)) * 100),
  );
  const completedCount = finished
    ? agents.length
    : progress.filter((value) => value >= 100).length;
  return (
    <SubagentList
      agents={agents}
      progress={progress}
      completedCount={completedCount}
      showSummary={!finished && completedCount === agents.length}
      summaryAgent={{
        name: args.summarizer?.name ?? "Summary",
        model: args.summarizer?.model ?? "",
      }}
    />
  );
};
