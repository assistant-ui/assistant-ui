// A TraceHub session (what the tracehub CLI uploads for one agent session at one commit, assistant-ui/tracehub's
// src/protocol/trace.ts) as a trajectory document, so TraceHub's page draws it as Tracelake does. TraceHub keeps
// less than an agent's own files: each turn's messages (the person's, the agent's replies, the harness's), the lines
// its edits added and removed per file, and the sub-agents it started, each with its own turns. So a step here is one
// message, a turn's file changes are file_write actions on its last reply, and each sub-agent is a trajectory of its
// own, started by a subagent action on that reply. There are no tool calls, token counts or costs to show.
import type {
  Action,
  TrajectoryDocument,
  ContentPart,
  Step,
  TrajectoryWithSteps,
} from "../types.ts";
import {
  documentMeta,
  finish,
  interrupted,
  link,
  NAMESPACE,
  sessionOf,
} from "./shared.ts";

/** TraceHub's shapes, as much of them as this reads (its protocol/trace.ts). */
export interface TracehubMessage {
  role: "user" | "agent" | "system";
  at: string;
  text: string;
  /** TraceHub emptied the text because it looks sensitive. */
  withheld?: true;
  /** The text in English, when it is in another language. */
  translation?: { from: string; text: string };
}

export interface TracehubTurn {
  at: string;
  messages: TracehubMessage[];
  changes: { path: string; added: number; removed: number }[];
  runs: { label: string; agent?: string; turns: TracehubTurn[] }[];
}

export interface TracehubSession {
  /** The session's id in its trace. */
  id: string;
  agent: string;
  title?: string;
  model?: string;
  committedAt: string;
  turns: TracehubTurn[];
}

function content(m: TracehubMessage): ContentPart[] {
  if (m.withheld)
    return [{ type: "text", text: "(Withheld: it looked sensitive.)" }];
  const parts: ContentPart[] = [{ type: "text", text: m.text }];
  if (m.translation)
    parts.push({
      type: "text",
      text: `In English (from ${m.translation.from}):\n\n${m.translation.text}`,
    });
  return parts;
}

/** The session's document: one finished trajectory for the session and one for each sub-agent under it, all in one session. */
export function fromTracehub(session: TracehubSession): TrajectoryDocument {
  const trajectories: TrajectoryWithSteps[] = [];

  /** One trajectory from its turns; `path` is its place in the session ("" for the session, "3.0" for a sub-agent). */
  const walk = (
    id: string,
    turns: TracehubTurn[],
    path: string,
    agent: string,
    label?: string,
    parent?: { trajectory: string; action: string },
  ) => {
    const t: TrajectoryWithSteps = {
      type: "trajectory",
      session_id: session.id,
      trajectory_id: id,
      trajectory: {
        ...(parent
          ? {
              parent_trajectory_id: parent.trajectory,
              parent_action_id: parent.action,
              parent_reason: "subagent",
            }
          : session.title !== undefined
            ? { title: session.title }
            : {}),
        // A trace is of a commit already made: its sessions are over.
        status: "completed",
        // The upload names the session's model only: a sub-agent's is unknown.
        agent: {
          name: agent,
          ...(label && { role: label }),
          ...(!parent && session.model && { model: { name: session.model } }),
        },
      },
      steps: [],
    };
    trajectories.push(t);
    turns.forEach((turn, i) => {
      const at = path ? `${path}.${i}` : `${i}`;
      const steps: Step[] = turn.messages.map((m) => ({
        source: m.role,
        start_time: m.at,
        content: content(m),
        ...(m.role === "agent" &&
          !parent &&
          session.model && { model: { name: session.model } }),
        extensions: { [NAMESPACE]: { tracehub_turn: at } },
      }));
      const actions: Action[] = turn.changes.map((c, j) => ({
        action_id: `${id}:${at}:change${j}`,
        type: "tool",
        name: "Edit",
        canonical: {
          type: "file_write",
          file_write: {
            path: c.path,
            operation: "edit",
            lines_added: c.added,
            lines_deleted: c.removed,
          },
        },
      }));
      const runs = turn.runs.map((run, j) => {
        const action = `${id}:${at}:run${j}`;
        const child = `${session.id}/${at}.${j}`;
        actions.push({
          action_id: action,
          type: "tool",
          name: "Agent",
          canonical: {
            type: "subagent",
            subagent: { trajectory_id: child, agent_name: run.label },
          },
        });
        return () =>
          walk(child, run.turns, `${at}.${j}`, run.agent ?? agent, run.label, {
            trajectory: id,
            action,
          });
      });
      if (actions.length) {
        let reply = [...steps].reverse().find((s) => s.source === "agent");
        if (!reply)
          steps.push(
            (reply = {
              source: "agent",
              start_time: turn.messages.at(-1)?.at ?? turn.at,
              extensions: { [NAMESPACE]: { tracehub_turn: at } },
            }),
          );
        reply.actions = actions;
      }
      t.steps.push(...steps);
      for (const run of runs) run();
    });
    interrupted(finish(t));
  };

  walk(session.id, session.turns, "", session.agent);
  const doc: TrajectoryDocument = {
    meta: documentMeta("tracehub"),
    sessions: [sessionOf(session.id, session.title, trajectories)],
    trajectories,
  };
  return link(doc);
}
