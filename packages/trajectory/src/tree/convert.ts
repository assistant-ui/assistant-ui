import type {
  Step,
  TrajectoryDocument,
  TrajectoryWithSteps,
} from "../types.ts";
import { MESSAGE_NAMESPACE } from "../convert/claude-code-channels.ts";
import { COMPACTED } from "../format.ts";
import { capitalize, mediaLabel } from "./action.ts";
import { callOf } from "./call.ts";
import { said, treeContext, type TreeContext } from "./context.ts";
import {
  trajectoryActionKey,
  trajectoryTime,
  trajectoryTotals,
} from "./document.ts";
import { plainOf, proseOf } from "./markdown.ts";
import type {
  Model,
  Part,
  StepNode,
  SubagentNode,
  Totals,
  TrajectoryNode,
  Via,
} from "./nodes.ts";
import { noticeOf, segmentsOf } from "./tasks.ts";

export { callOf } from "./call.ts";
export { foldKeyOf, treeContext, type TreeContext } from "./context.ts";

function viaOf(step: Step): Via | undefined {
  const via = step.extensions?.[MESSAGE_NAMESPACE]?.["via"] as
    | Partial<Via>
    | undefined;
  return typeof via?.label === "string" && via.label
    ? {
        label: via.label,
        ...(typeof via.channel === "string" && { channel: via.channel }),
      }
    : undefined;
}

/** A model id as people say it: `claude-opus-5-5` reads `Opus 5.5`. */
function modelName(id: string): string {
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d))?(?:-\d{8})?$/.exec(id);
  if (claude) {
    return `${capitalize(claude[1]!)} ${claude[2]}${claude[3] ? `.${claude[3]}` : ""}`;
  }
  if (/^gemini-[\w.-]+$/.test(id)) {
    return id
      .split("-")
      .map((word) => (/^\d/.test(word) ? word : capitalize(word)))
      .join(" ");
  }
  return id;
}

const EFFORTS: Record<string, string> = {
  minimal: "Minimal",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
};

const part = (
  content: { type: "root"; children: Part["children"]; data?: object },
  data: { part: Part["data"]["part"] } & Record<string, unknown>,
) => ({ ...content, data: { ...content.data, ...data } }) as Part;

/** The summary stands alone even when the step describes its own failure. */
function recordsOf({ error, compaction }: Step, hasText: boolean): Part[] {
  const records: Part[] = [];
  if (compaction) {
    const text = [COMPACTED, compaction.summary?.trim()].filter(Boolean);
    records.push(part(plainOf(text.join("\n")), { part: "system" }));
  }
  const reason = error?.message?.trim();
  if (!hasText && reason)
    records.push(part(plainOf(reason), { part: "system", failed: true }));
  return records;
}

/**
 * A step as the transcript draws it. `index` is its place among its
 * trajectory's steps; `original` is the step as `context`'s document holds
 * it, when `step` is a copy (a server's, with its long outputs cut).
 */
export function stepToTree(
  step: Step,
  index: number,
  entry: TrajectoryWithSteps,
  context: TreeContext,
  original: Step = step,
): StepNode {
  const hiddenBy = context.hidden.get(original);
  const start = trajectoryTime(step.start_time);
  const end = trajectoryTime(step.end_time);
  const input = step.metrics?.input_tokens;
  const output = step.metrics?.output_tokens;
  const children: StepNode["children"] = [];
  if (step.source === "user") {
    const text = said(step);
    const via = viaOf(step);
    if (text) {
      children.push(
        part(
          proseOf(text),
          via ? { part: "message", via } : { part: "prompt" },
        ),
      );
    }
  } else if (step.source === "system") {
    const text = said(step);
    const segments = text ? segmentsOf(text) : [];
    // A reminder or a notice has words, but not the step's own.
    const hasText = segments.some((segment) => typeof segment === "string");
    children.push(...recordsOf(step, hasText));
    for (const segment of segments) {
      if (typeof segment === "string") {
        const tag = /^\s*<([A-Za-z][\w:-]*)/.exec(segment)?.[1];
        children.push(
          part(plainOf(segment), {
            part: "system",
            ...(tag && { tag }),
            ...(step.error && { failed: true }),
          }),
        );
      } else if ("reminder" in segment) {
        children.push(part(plainOf(segment.reminder), { part: "reminder" }));
      } else {
        const status = segment.status?.toLowerCase();
        const linked =
          segment.toolUseId === undefined
            ? undefined
            : context.calls.get(segment.toolUseId);
        const { result, at: _at, ...notice } = noticeOf(segment, context.read);
        const content = result ?? {
          type: "root" as const,
          children: [],
          data: { lines: 0, chars: 0 },
        };
        children.push(
          part(content, {
            part: "notice",
            lines: content.data.lines,
            chars: content.data.chars,
            ...notice,
            ...(segment.toolUseId !== undefined && {
              toolUseId: segment.toolUseId,
            }),
            failed:
              status !== undefined &&
              status !== "completed" &&
              status !== "done" &&
              status !== "success",
            ...(linked && { linked }),
          }),
        );
      }
    }
  } else if (step.source === "agent") {
    const actions = new Map(
      (step.actions ?? []).map((action) => [action.action_id, action]),
    );
    for (const content of step.content ?? []) {
      const action =
        content.action_id === undefined
          ? undefined
          : actions.get(content.action_id);
      if (action) {
        children.push(callOf(action, entry, context));
        actions.delete(action.action_id);
      } else if (
        content.action_id === undefined &&
        (content.type ?? "text") === "text" &&
        content.text?.trim()
      ) {
        children.push(part(proseOf(content.text.trim()), { part: "text" }));
      } else if (content.source) {
        children.push(
          part(proseOf(content.text || mediaLabel(content)!), {
            part: "text",
          }),
        );
      } else if (content.reasoning?.text?.trim()) {
        children.push(
          part(proseOf(content.reasoning.text.trim()), { part: "thought" }),
        );
      }
    }
    for (const action of actions.values())
      children.push(callOf(action, entry, context));
  }
  return {
    type: "step",
    id: step.step_id === undefined ? `#${index}` : `${step.step_id}`,
    source: step.source ?? "",
    ...(Number.isInteger(step.step_id) && { stepId: step.step_id! }),
    ...(start !== undefined && { start }),
    ...(end !== undefined && { end }),
    ...((input !== undefined || output !== undefined) && {
      tokens: {
        ...(input !== undefined && { input }),
        ...(output !== undefined && { output }),
      },
    }),
    ...(hiddenBy !== undefined && { hiddenBy }),
    children,
  };
}

function modelOf(entry: TrajectoryWithSteps): Model | undefined {
  const model =
    entry.trajectory.agent?.model ??
    entry.steps.find((step) => step.model)?.model;
  return model?.name
    ? {
        name: modelName(model.name),
        claude: model.name.startsWith("claude-"),
        ...(model.reasoning_effort !== undefined && {
          effort: Object.hasOwn(EFFORTS, model.reasoning_effort)
            ? EFFORTS[model.reasoning_effort]!
            : model.reasoning_effort,
        }),
      }
    : undefined;
}

/** What a whole document cost (trajectoryTotals' rules), as the root trajectory's totals. */
export function totalsOf(document: TrajectoryDocument): Totals {
  const t = trajectoryTotals(document);
  return {
    ...(t.total_duration_ms !== undefined && {
      durationMs: t.total_duration_ms,
    }),
    ...(t.total_steps !== undefined && { steps: t.total_steps }),
    ...(t.total_input_tokens !== undefined && {
      inputTokens: t.total_input_tokens,
    }),
    ...(t.total_output_tokens !== undefined && {
      outputTokens: t.total_output_tokens,
    }),
    ...(t.total_cost_usd !== undefined && { costUsd: t.total_cost_usd }),
  };
}

/** A run's node without its children: the root trajectory, or a subagent with the call that started it. */
export function headerOf(
  entry: TrajectoryWithSteps,
  call?: string,
): TrajectoryNode | SubagentNode {
  const model = modelOf(entry);
  const facts = {
    id: entry.trajectory_id,
    ...(model && { model }),
    ...(entry.trajectory.status !== undefined && {
      status: entry.trajectory.status,
    }),
  };
  return call === undefined
    ? { type: "trajectory", ...facts, children: [] }
    : { type: "subagent", ...facts, call, children: [] };
}

export interface ToTreeOptions {
  /** Converts one step; a server passes its cache here. */
  step?: (
    step: Step,
    index: number,
    entry: TrajectoryWithSteps,
    context: TreeContext,
  ) => StepNode;
}

/**
 * A document as a tree: its run (trajectoryLineage's first root), each of
 * its steps, and each subagent after the step whose call started it. Its
 * code has no tokens until `highlight` adds them. Undefined for a document
 * with no trajectory.
 */
export function toTree(
  document: TrajectoryDocument,
  options: ToTreeOptions = {},
): TrajectoryNode | undefined {
  const context = treeContext(document);
  const convert = options.step ?? stepToTree;
  const root = context.lineage.roots[0];
  const fill = (
    node: TrajectoryNode | SubagentNode,
    entry: TrajectoryWithSteps,
  ) => {
    const steps =
      context.lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
    steps.forEach((step, i) => {
      node.children.push(convert(step, i, entry, context));
      for (const action of step.actions ?? []) {
        for (const child of context.lineage.byAction.get(
          trajectoryActionKey(entry.trajectory_id, action.action_id),
        ) ?? []) {
          const sub = headerOf(child, action.action_id) as SubagentNode;
          fill(sub, child);
          node.children.push(sub);
        }
      }
    });
  };
  if (!root) return undefined;
  const tree = headerOf(root) as TrajectoryNode;
  tree.totals = totalsOf(document);
  fill(tree, root);
  return tree;
}
