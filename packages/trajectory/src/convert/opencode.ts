import type {
  Action,
  ContentPart,
  OutputContentPart,
  Step,
  TrajectoryDocument,
  TrajectoryStatus,
} from "../types.ts";
import { finish, interrupted, oneLogDocument } from "./shared.ts";

const CONVERTER = "opencode@1";
type Json = Record<string, unknown>;
const isObj = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : undefined);
const time = (value: unknown) =>
  typeof value === "number" ? new Date(value).toJSON() : undefined;

function errorMessage(error: unknown) {
  if (!isObj(error)) return str(error);
  return (
    (isObj(error.data) ? str(error.data.message) : undefined) ??
    str(error.message) ??
    str(error.name)
  );
}

function outputOf(state: Json): OutputContentPart[] {
  const out: OutputContentPart[] = [];
  if (state.status === "completed" && typeof state.output === "string")
    out.push({ type: "text", text: state.output });
  const items = state.content ?? state.attachments;
  if (!Array.isArray(items)) return out;
  for (const item of items) {
    if (!isObj(item)) continue;
    if (item.type === "text" && typeof item.text === "string")
      out.push({ type: "text", text: item.text });
    if (item.type !== "file" || typeof item.mime !== "string") continue;
    const uri = str(item.uri) ?? str(item.url);
    if (!uri) continue;
    const filename = str(item.name) ?? str(item.filename);
    const media = item.mime.split("/")[0];
    out.push({
      type:
        media === "image" || media === "audio" || media === "video"
          ? media
          : "document",
      source: { media_type: item.mime, uri, ...(filename && { filename }) },
      text: filename ?? item.mime,
    });
  }
  return out;
}

const toolId = (part: Json) => str(part.callID) ?? str(part.id);

// A later native ID must never alias a synthesized one. Only scan sessions
// that actually contain a tool without an ID.
function* fallbackIds(messages: unknown[]): Generator<string, never> {
  const reserved = new Set<string>();
  for (const message of messages) {
    if (!isObj(message)) continue;
    const parts = message.parts ?? message.content;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (!isObj(part) || part.type !== "tool") continue;
      const id = toolId(part);
      if (id) reserved.add(id);
    }
  }
  for (let n = 1; ; n++) {
    const id = `opencode:${n}`;
    if (!reserved.has(id)) yield id;
  }
}

function actionOf(
  part: Json,
  fallback: Generator<string, never> | undefined,
): Action | undefined {
  const name = str(part.tool) ?? str(part.name);
  if (!name) return;
  const id = toolId(part) ?? (isObj(part.state) && fallback?.next().value);
  if (!id) return;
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
    const message = errorMessage(state.error);
    if (message) action.error = { message };
  } else if ((name === "bash" || name === "shell") && isObj(state.metadata)) {
    const { status, exit, signal, timeout, killed } = state.metadata;
    if (status === "running") {
      action.task_detached = true;
      return action;
    }
    const command = str(action.arguments?.command);
    if (typeof exit === "number" && Number.isInteger(exit) && command)
      action.canonical = {
        type: "shell_command",
        shell_command: { command, exit_code: exit },
      };
    // OpenCode 1.x records a null exit for a timeout or abort.
    if (exit === null || timeout === true || killed === true || str(signal))
      action.errored = true;
  }
  const output = outputOf(state);
  if (output.length) action.output = output;
  // The tree treats end_time as success even when the export omitted the result.
  if ((action.errored || action.output) && isObj(timing)) {
    const end = time(timing.end ?? timing.completed);
    if (end) action.end_time = end;
  }
  return action;
}

function stepOf(
  message: Json,
  fallback: Generator<string, never>,
): Step | undefined {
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
      const action = actionOf(part, isObj(message.info) ? fallback : undefined);
      if (!action) continue;
      (step.actions ??= []).push(action);
      content.push({ type: "action", action_id: action.action_id });
    } else if (
      part.type === "text" &&
      !(role === "user" && part.synthetic === true) &&
      typeof part.text === "string" &&
      part.text
    ) {
      content.push({ type: "text", text: part.text });
    }
  }
  if (typeof info.id === "string") step.event_ids = [info.id];
  if (isObj(info.time)) {
    const start = time(info.time.created);
    const end = time(info.time.completed);
    if (start) step.start_time = start;
    if (end) step.end_time = end;
  }
  if (role === "assistant") {
    if (
      isObj(info.error) &&
      (info.error.name === "MessageAbortedError" ||
        info.error.type === "aborted")
    ) {
      step.stop_reason = "cancelled";
    } else if (info.error || info.finish === "error") {
      step.stop_reason = "errored";
      const text = errorMessage(info.error);
      if (text) {
        step.error = { message: text };
        if (!content.some((part) => part.text === text))
          content.push({ type: "text", text });
      }
    } else if (info.finish === "length") step.stop_reason = "max_tokens";
    else if (info.finish === "content-filter") step.stop_reason = "refused";
    else if (info.finish === "stop" && content.length)
      step.stop_reason = "completed";
    else if (step.actions) step.stop_reason = "tools";
  }
  return content.length || step.stop_reason ? step : undefined;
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
  let status: TrajectoryStatus | undefined;
  const fallback = fallbackIds(session.messages);
  for (const message of session.messages) {
    if (!isObj(message)) continue;
    if (message.type === "idle") {
      if (message.outcome === "succeeded") status = "completed";
      if (message.outcome === "interrupted") status = "cancelled";
      if (message.outcome === "failed") {
        status = "failed";
        const text = errorMessage(message.error);
        if (text && text !== steps.at(-1)?.error?.message) {
          const at = isObj(message.time) && time(message.time.created);
          steps.push({
            source: "system",
            error: { message: text },
            content: [{ type: "text", text }],
            ...(at && { start_time: at }),
          });
        }
      }
      continue;
    }
    if (message.type === "user" || message.type === "assistant")
      status = undefined;
    const step = stepOf(message, fallback);
    if (step) steps.push(step);
  }
  const trajectory = finish({
    type: "trajectory",
    session_id: id,
    trajectory_id: id,
    trajectory: {
      agent: { name: "opencode" },
      ...(status && { status }),
      ...(typeof title === "string" && { title }),
      ...(cwd && { environments: [{ cwd }] }),
    },
    steps,
  });
  return oneLogDocument(CONVERTER, [interrupted(trajectory)], id, str(title));
}
