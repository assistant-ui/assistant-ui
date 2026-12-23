import type {
  Action,
  ContentPart,
  Step,
  TrajectoryDocument,
} from "../types.ts";
import { finish, interrupted, oneLogDocument } from "./shared.ts";

const CONVERTER = "opencode@1";
type Json = Record<string, unknown>;
const isObj = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const time = (value: unknown) =>
  typeof value === "number" ? new Date(value).toJSON() : undefined;

function actionOf(part: Json): Action | undefined {
  const name = str(part.tool) ?? str(part.name);
  const id = str(part.callID) ?? str(part.id);
  if (!name || !id) return;
  const action: Action = { type: "tool", action_id: id, name };
  const state = part.state;
  if (!isObj(state)) return action;
  if (isObj(state.input)) action.arguments = state.input;
  const timing = isObj(state.time) ? state.time : part.time;
  if (isObj(timing)) {
    const start = time(timing.start ?? timing.created);
    if (start) action.start_time = start;
  }
  if (state.status !== "completed" && state.status !== "error") return action;
  if (state.status === "error") {
    action.errored = true;
    const message = str(isObj(state.error) ? state.error.message : state.error);
    if (message) action.error = { message };
  }
  if (typeof state.output === "string" && !action.errored) {
    action.output = [{ type: "text", text: state.output }];
  } else if (Array.isArray(state.content)) {
    for (const item of state.content) {
      if (item?.type === "text" && typeof item.text === "string")
        (action.output ??= []).push({ type: "text", text: item.text });
    }
  }
  // An end time alone marks a call as done in the transcript.
  if ((action.errored || action.output) && isObj(timing)) {
    const end = time(timing.end ?? timing.completed);
    if (end) action.end_time = end;
  }
  return action;
}

function stepOf(message: Json): Step | undefined {
  // OpenCode 1.x wraps message metadata in info. 2.x puts it on the message.
  const info = isObj(message.info) ? message.info : message;
  const role = info.role ?? info.type;
  if (role !== "user" && role !== "assistant") return;
  const parts = message.parts ?? message.content;
  const content: ContentPart[] = [];
  const step: Step = { source: role === "user" ? "user" : "agent", content };
  if (role === "user" && typeof message.text === "string" && message.text)
    content.push({ type: "text", text: message.text });
  for (const part of Array.isArray(parts) ? parts : []) {
    if (!isObj(part)) continue;
    if (part.type === "tool" && role === "assistant") {
      const action = actionOf(part);
      if (!action) continue;
      (step.actions ??= []).push(action);
      content.push({ type: "action", action_id: action.action_id });
    } else if (
      part.type === "text" &&
      typeof part.text === "string" &&
      part.text
    ) {
      content.push({ type: "text", text: part.text });
    }
  }
  const failed =
    role === "assistant" && (info.error || info.finish === "error");
  if (!content.length && !failed) return;
  if (typeof info.id === "string") step.event_ids = [info.id];
  if (isObj(info.time)) {
    const start = time(info.time.created);
    const end = time(info.time.completed);
    if (start) step.start_time = start;
    if (end) step.end_time = end;
  }
  if (role === "assistant") {
    if (failed) {
      step.stop_reason = "errored";
      if (isObj(info.error)) {
        const error = isObj(info.error.data) ? info.error.data : info.error;
        if (typeof error.message === "string")
          step.error = { message: error.message };
      }
    } else if (info.finish === "length") step.stop_reason = "max_tokens";
    else if (info.finish === "content-filter") step.stop_reason = "refused";
    else if (info.finish === "stop") step.stop_reason = "completed";
    else if (step.actions) step.stop_reason = "tools";
  }
  return step;
}

/** Converts one parsed OpenCode session export into a trajectory document. */
export function fromOpenCode(session: unknown): TrajectoryDocument {
  if (
    !isObj(session) ||
    !isObj(session.info) ||
    !Array.isArray(session.messages)
  )
    return oneLogDocument(CONVERTER, [], undefined);
  const { id, title, location, directory } = session.info;
  if (typeof id !== "string" || !id)
    return oneLogDocument(CONVERTER, [], undefined);
  const cwd = str(isObj(location) ? location.directory : directory);
  const steps: Step[] = [];
  for (const message of session.messages) {
    if (!isObj(message)) continue;
    const step = stepOf(message);
    if (step) steps.push(step);
  }
  const trajectory = finish({
    type: "trajectory",
    session_id: id,
    trajectory_id: id,
    trajectory: {
      agent: { name: "opencode" },
      ...(typeof title === "string" && { title }),
      ...(cwd && { environments: [{ cwd }] }),
    },
    steps,
  });
  return oneLogDocument(CONVERTER, [interrupted(trajectory)], id, str(title));
}
