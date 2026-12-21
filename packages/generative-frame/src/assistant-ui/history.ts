import { applyWidgetEdits, type WidgetEdit } from "../tools/edits";
import { toolCalls, type MessageLike, type ToolCall } from "./tool-calls";

export type { MessageLike };

type WidgetReplay = {
  calls: readonly ToolCall[];
  next: number;
  codes: Map<string, string>;
  replayed: Map<string, string | undefined>;
};

/** A thread swaps its `messages` array on every change, so one replay per array serves every mounted call instead of one replay per call. */
const replays = new WeakMap<readonly MessageLike[], WidgetReplay>();

/**
 * The code of a widget right after the `show_widget` or `edit_widget` call
 * `toolCallId`, replayed from the thread: shows set the title's code, edits
 * apply to it. Undefined when the call is unknown or its edits do not apply.
 */
export function resolveWidgetCode(
  messages: readonly MessageLike[],
  toolCallId: string,
): string | undefined {
  let replay = replays.get(messages);
  if (!replay) {
    replay = {
      calls: [...toolCalls(messages)],
      next: 0,
      codes: new Map(),
      replayed: new Map(),
    };
    replays.set(messages, replay);
  }
  const { calls, codes, replayed } = replay;
  while (!replayed.has(toolCallId) && replay.next < calls.length) {
    const call = calls[replay.next]!;
    const title =
      typeof call.args["title"] === "string" ? call.args["title"] : "";
    let code: string | undefined;
    if (
      call.name === "show_widget" &&
      typeof call.args["widget_code"] === "string"
    ) {
      code = call.args["widget_code"];
    } else if (
      call.name === "edit_widget" &&
      Array.isArray(call.args["edits"])
    ) {
      const previous = codes.get(title);
      const applied =
        previous === undefined
          ? undefined
          : applyWidgetEdits(previous, call.args["edits"] as WidgetEdit[]);
      code = applied?.ok ? applied.code : undefined;
    }
    if (code !== undefined) codes.set(title, code);
    // When an id occurs more than once, its first call gives the answer.
    if (!replayed.has(call.id)) replayed.set(call.id, code);
    replay.next++;
  }
  return replayed.get(toolCallId);
}

/**
 * The `show_widget` call that created the widget a `show_widget` or
 * `edit_widget` call renders, so every version of a widget can share a
 * host-chosen storage id. Undefined when the call or its widget is unknown.
 */
export function resolveWidgetOrigin(
  messages: readonly MessageLike[],
  toolCallId: string,
): string | undefined {
  const origins = new Map<string, string>();
  for (const call of toolCalls(messages)) {
    const title =
      typeof call.args["title"] === "string" ? call.args["title"] : "";
    if (call.name === "show_widget") origins.set(title, call.id);
    if (call.id === toolCallId) {
      return call.name === "show_widget" || call.name === "edit_widget"
        ? origins.get(title)
        : undefined;
    }
  }
  return undefined;
}
