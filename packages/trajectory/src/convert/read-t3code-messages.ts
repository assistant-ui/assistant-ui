// The last messages of a T3 Code thread, read from its end up, for a reader that never loads the whole thread:
// read-messages.ts's page, from rows of T3 Code's database instead of a log's lines.
import type { Step } from "../types.ts";
import { messageFrom } from "./message.ts";
import type { MessagePage } from "./read-messages.ts";
import { NAMESPACE } from "./shared.ts";
import { t3code, t3codeThread, type T3CodeFoldOptions } from "./t3code.ts";

/** The item a step begins with. */
const startOf = (step: Step) =>
  (step.extensions![NAMESPACE]!["items"] as string[])[0]!;

/** How many rows it takes before it looks whether they make a page; each time twice as many. */
const ROWS = 64;

/**
 * The last messages of a thread, in its order: `count`, or a few more where one answer's start isn't certain yet or one
 * row holds several (a channel's events). A message's id is that of the first turn item it is made of, and `above` is
 * where the page starts: `at` its first row's ordinal, `line` that row's id.
 */
export function readT3CodeMessages(
  {
    records,
    rows,
    ...options
  }: T3CodeFoldOptions & {
    /** The thread's runs, attempts, provider turns, nodes and runtime requests, each as t3codeFold takes it (JSON). */
    records: Iterable<string>;
    /**
     * The payload_json of its turn items, the last first (by ordinal, then turn_item_id); for the page above, from the
     * item `above` names on, that one too: it tells whether its turn began above. It isn't asked for many more than the
     * page needs.
     */
    rows: Iterable<string>;
  },
  /** `tip`: `above.line` of the page below; none: these are the thread's last. */
  { count, tip }: { count: number; tip?: string },
): MessagePage {
  if (!(count >= 1))
    throw new Error("readT3CodeMessages: count must be at least 1");
  const thread = t3codeThread({ ...options, tip });
  let lines = 0;
  for (const record of records) thread.line(record, ++lines);

  /** A page starts neither inside a row nor at a note, which doesn't tell the page above whether the turn went on. */
  const isRowStart = (i: number) => {
    const name = startOf(thread.steps[i]!);
    return name !== startOf(thread.steps[i - 1]!) && !thread.isNote(name);
  };
  /** The steps of the page and above it: those before the tip's. */
  const lengthOf = () => {
    const end = thread.steps.findIndex((step) => startOf(step) === tip);
    return end < 0 ? thread.steps.length : end;
  };
  /**
   * Whether step `i` starts there whatever stands above the rows read so far: a call may go with calls above them. Every
   * step below such a one is certain too.
   */
  const isStart = (i: number) =>
    i > 0 &&
    startOf(thread.steps[i]!) !== startOf(thread.steps[i - 1]!) &&
    (thread.steps[i]!.source !== "agent" ||
      thread.steps[i - 1]!.source !== "agent" ||
      thread.steps[i]!.content?.[0]?.type !== "action");
  let first: number | undefined;
  let read = 0;
  let next = ROWS;
  for (const row of rows) {
    thread.line(row, ++lines);
    if (++read < next) continue;
    next *= 2;
    let i = lengthOf() - count;
    while (i > 0 && !isRowStart(i)) i--;
    let certain = i;
    while (certain > 0 && !isStart(certain)) certain--;
    if (certain <= 0) continue;
    // A stop's note that comes to light can move the starts below it.
    if (thread.isUnsureFrom(startOf(thread.steps[certain]!))) continue;
    first = i;
    break;
  }
  const { steps, running } = thread;
  const end = lengthOf();
  if (first === undefined) {
    first = Math.max(0, end - count);
    while (first > 0 && !isRowStart(first)) first--;
  }

  const page = steps.slice(first, end);
  const last = page.findLastIndex(({ source }) => source !== "system");
  const line = page[0] && startOf(page[0]);
  return {
    messages: page.map((step, i) => {
      const name = startOf(step);
      // A row that holds several messages gives its id to the last.
      let more = 0;
      while (page[i + more + 1] && startOf(page[i + more + 1]!) === name)
        more++;
      return messageFrom(step, {
        id: more ? `${name}#${more}` : name,
        harness: t3code.agent,
        isLast: tip === undefined && i >= last,
        running,
      });
    }),
    above: first > 0 && line ? { at: thread.ordinalOf(line), line } : undefined,
  };
}
