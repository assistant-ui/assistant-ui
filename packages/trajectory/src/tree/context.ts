import type {
  Action,
  Step,
  TrajectoryDocument,
  TrajectoryWithSteps,
} from "../types.ts";
import { clipText } from "../clipText.ts";
import {
  agentIdOf,
  argOf,
  kindOf,
  mediaLabel,
  outputOf,
  skillNameOf,
  stateOf,
  str,
} from "./action.ts";
import {
  trajectoryActionKey,
  trajectoryLineage,
  trajectoryTime,
  type TrajectoryLineage,
} from "./document.ts";
import { proseOf } from "./markdown.ts";
import { taskState, type CallNode, type Notice, type Prose } from "./nodes.ts";
import {
  isBackground,
  noticeOf,
  segmentsOf,
  type TaskNotice,
} from "./tasks.ts";

export const said = (step: Step) =>
  (step.content ?? [])
    .map((part) => {
      if (part.action_id !== undefined) return "";
      if (part.text && ((part.type ?? "text") === "text" || part.source))
        return part.text;
      const label = mediaLabel(part);
      return label ? `\n${label}\n` : "";
    })
    .join("")
    .trim();

/** Claude Code loads a skill's instructions as the next message after its call, headed by this line. */
const SKILL_BASE = /^Base directory for this skill: [^\n]*\n*/;

/**
 * What a step's nodes need from the rest of the document: the agents the run
 * started, the calls a notification can point back at, the skills' loads,
 * and what later steps fold onto earlier calls. Cheap: no markdown, folding
 * or highlighting.
 */
export interface TreeContext {
  /** How a notification's result is read; as Markdown unless given. */
  read?: (text: string) => Prose;
  lineage: TrajectoryLineage;
  agents: Map<string, string>;
  /** Each call of the shown run and its subagents, with the calls (outermost first) that hold it. */
  calls: Map<string, string[]>;
  /** Each skill call's description, and the instructions the step after it carried (drawn with the call instead). */
  skills: Map<string, { description?: string; instructions?: string }>;
  hidden: Map<Step, string>;
  notices: Map<string, TaskNotice[]>;
  started: Map<string, number>;
}

export function treeContext(document: TrajectoryDocument): TreeContext {
  const lineage = trajectoryLineage(document);
  const agents = new Map<string, string>();
  const notices = new Map<string, TaskNotice[]>();
  const started = new Map<string, number>();
  const skills = new Map<
    string,
    { description?: string; instructions?: string }
  >();
  const hidden = new Map<Step, string>();
  for (const entry of document.trajectories) {
    const known = entry.trajectory.agent?.skills ?? [];
    let waiting: Action[] = [];
    for (const step of entry.steps) {
      for (const action of step.actions ?? []) {
        const at = trajectoryTime(action.start_time ?? step.start_time);
        if (at !== undefined) started.set(action.action_id, at);
        if (kindOf(action) === "task") {
          const id = agentIdOf(action);
          let name =
            str(action.arguments?.["description"]) ??
            action.canonical?.subagent?.agent_name;
          if (name == null) {
            const message = argOf(action, "message")?.split("\n", 1)[0];
            if (message !== undefined) name = clipText(message, 60);
          }
          if (id && name) agents.set(id, name);
        }
      }
      if (step.source === "agent") {
        waiting = (step.actions ?? []).filter(
          (action) => kindOf(action) === "skill",
        );
        for (const action of waiting) {
          const name = skillNameOf(action);
          const description = known.find(
            (skill) => skill.name === name,
          )?.description;
          skills.set(action.action_id, {
            ...(description !== undefined && { description }),
          });
        }
        continue;
      }
      const text = said(step);
      if (text.includes("<task-notification>")) {
        const at = trajectoryTime(step.start_time);
        for (const segment of segmentsOf(text)) {
          if (typeof segment === "object" && "toolUseId" in segment) {
            if (segment.toolUseId)
              notices.set(segment.toolUseId, [
                ...(notices.get(segment.toolUseId) ?? []),
                { ...segment, ...(at !== undefined && { at }) },
              ]);
          }
        }
      }
      const action = waiting[0];
      if (!action || !SKILL_BASE.test(text)) continue;
      waiting = waiting.slice(1);
      skills.get(action.action_id)!.instructions = text.replace(SKILL_BASE, "");
      hidden.set(step, action.action_id);
    }
  }
  const calls = new Map<string, string[]>();
  const walk = (entry: TrajectoryWithSteps, outer: string[]) => {
    for (const step of lineage.ownSteps.get(entry.trajectory_id) ??
      entry.steps) {
      for (const action of step.actions ?? []) {
        calls.set(action.action_id, outer);
        lineage.byAction
          .get(trajectoryActionKey(entry.trajectory_id, action.action_id))
          ?.forEach((child) => walk(child, [...outer, action.action_id]));
      }
    }
  };
  if (lineage.roots[0]) walk(lineage.roots[0], []);
  return { lineage, agents, calls, skills, hidden, notices, started };
}

/** What later steps say of a call, as the text it is made of: when this changes, so does its call node. */
export function foldKeyOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
): string {
  const notices = context.notices.get(action.action_id);
  const said = notices?.map((notice) => noticeOf(notice, context.read));
  const kind = kindOf(action);
  return JSON.stringify([
    said ?? null,
    kind === "skill"
      ? (context.skills.get(action.action_id)?.instructions ?? null)
      : null,
    kind === "task" ? (progressOf(action, entry, context, said) ?? null) : null,
  ]);
}

/** Folds what later steps say onto a call: a task's notifications and latest words, a skill's instructions. */
export function foldOnto(
  call: CallNode,
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
) {
  const notices = context.notices.get(action.action_id);
  if (notices?.length)
    call.notices = notices.map((notice) => noticeOf(notice, context.read));
  const instructions = context.skills.get(action.action_id)?.instructions;
  if (instructions !== undefined && call.kind === "skill")
    call.instructions = proseOf(instructions);
  if (call.kind === "task") {
    const progress = progressOf(action, entry, context, call.notices);
    if (progress) call.progress = proseOf(progress);
  }
}

/** While a subagent runs, the last thing it said, from its own steps when the trace holds them. */
function progressOf(
  action: Action,
  entry: TrajectoryWithSteps,
  context: TreeContext,
  notices: Notice[] | undefined,
): string | undefined {
  const start = context.started.get(action.action_id);
  const end = trajectoryTime(action.end_time);
  const state = taskState({
    ...(start !== undefined && { start }),
    ...(end !== undefined && { end }),
    status: stateOf(action),
    ...(notices && { notices }),
    task: { background: isBackground(action), output: !!outputOf(action) },
  });
  if (state.state !== "running" && state.state !== "background")
    return undefined;
  const children =
    context.lineage.byAction.get(
      trajectoryActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];
  for (const child of [...children].reverse()) {
    const steps =
      context.lineage.ownSteps.get(child.trajectory_id) ?? child.steps;
    for (const step of [...steps].reverse()) {
      const text = step.source === "agent" ? said(step) : "";
      if (text) return text;
    }
  }
  return undefined;
}
