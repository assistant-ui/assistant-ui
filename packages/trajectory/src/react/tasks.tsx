"use client";

import { useState } from "react";
import { BotIcon } from "lucide-react";
import {
  taskState,
  type CallNode,
  type NoticePart,
  type Prose as ProseNode,
} from "../tree/nodes.ts";
import { cn } from "./content.tsx";
import { TaskChip, usageLine } from "./progress.tsx";
import { Block, Folded, ICON, Section, STATE_COLOR } from "./rows.tsx";
import { useTranscript } from "./transcript-context.ts";

export function TaskNoticeRow({
  notice,
  calls,
}: {
  notice: ProseNode & { data: NoticePart };
  calls: ReadonlySet<string>;
}) {
  const { scroller } = useTranscript();
  const { data } = notice;
  const id = data.toolUseId;
  // Its call, or the outermost call that holds it, is on the page.
  const holder = data.linked?.[0] ?? id;
  const linked =
    data.linked !== undefined && holder !== undefined && calls.has(holder);
  const showCall = () => {
    // A shell call's row is its button; any other call's row holds one.
    const rowOf = (callId: string) => {
      const target = (scroller ?? document).querySelector<HTMLElement>(
        `[data-action-id="${CSS.escape(callId)}"]`,
      );
      return target?.matches("button")
        ? target
        : (target?.querySelector<HTMLElement>("button") ?? undefined);
    };
    // A subagent's call shows once the calls that hold it are open: open each, outermost first, then focus it.
    const open = (outer: readonly string[]) => {
      const [next, ...rest] = outer;
      if (next === undefined) {
        const row = id === undefined ? undefined : rowOf(id);
        row?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        row?.focus({ preventScroll: true });
        return;
      }
      const holder = rowOf(next);
      if (holder?.getAttribute("aria-expanded") === "false") holder.click();
      requestAnimationFrame(() => open(rest));
    };
    open(data.linked ?? []);
  };
  const usage = usageLine(data);
  return (
    <li aria-label="Task notification" className="min-w-0">
      <Block quiet icon={<BotIcon className={ICON} strokeWidth={1.5} />}>
        <p className="text-[12.5px] break-words">
          {data.summary ?? `Task ${data.status ?? "finished"}`}
          {data.failed ? (
            <span
              data-slot="trajectory-transcript-notice-status"
              className={cn("ms-1.5", STATE_COLOR.failed)}
            >
              {data.status}
            </span>
          ) : null}
          {linked ? (
            <button
              type="button"
              onClick={showCall}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring ms-1.5 rounded-sm underline-offset-2 outline-none hover:underline focus-visible:ring-1"
            >
              Show call
            </button>
          ) : null}
        </p>
        {/* A notice whose call the trace holds is a pointer back to it: its result shows in the call's response. */}
        {notice.children.length && !linked ? (
          <div className="mt-1">
            <Folded node={notice} toggle={false} />
          </div>
        ) : null}
        {usage && !linked ? (
          <p className="text-muted-foreground mt-1 text-[11.5px]">{usage}</p>
        ) : null}
      </Block>
    </li>
  );
}

/**
 * A subagent call: what it came back with first (a background launch's
 * result from the notification that it finished, never the launch receipt;
 * else its own words), or while it runs, how long so far and the last thing
 * it said; then its brief, folded.
 */
export function TaskResponse({ call }: { call: CallNode }) {
  const all = call.notices ?? [];
  const notice = all.at(-1);
  // A subagent notifies again each time it stops: the latest says where it stands, the earlier ones what it said then.
  const earlier = all.slice(0, -1).filter((n) => n.result);
  const facts = call.task!;
  const task = taskState({ ...call, task: facts });
  const result = notice?.result ?? facts.result;
  // Its notification's row only points here once its call is on the page.
  const usage = notice && usageLine(notice);
  const open = task.state === "running" || task.state === "background";
  const progress = open ? call.progress : undefined;
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-y-1">
        {facts.title ? (
          <p className="text-sm font-medium">{facts.title}</p>
        ) : null}
        <TaskChip task={task} />
      </div>
      <Section
        label={open && (result || progress) ? "Latest update" : "Result"}
      >
        {task.state === "failed" && !result ? (
          <TaskOutput text={facts.failure ?? ""} failed />
        ) : result ? (
          <Folded node={result} lines={12} />
        ) : progress ? (
          <Folded node={progress} lines={6} />
        ) : open ? (
          <p className="text-muted-foreground text-xs">
            {task.state === "running"
              ? "Still running: its result shows here when it ends."
              : "Launched in the background: its result shows here once a notification brings it."}
          </p>
        ) : (
          <p className="text-muted-foreground text-xs">No result recorded.</p>
        )}
        {usage ? (
          <p className="text-muted-foreground mt-1 text-[11.5px]">{usage}</p>
        ) : null}
      </Section>
      {earlier.length ? (
        <Section label="Earlier updates">
          <div className="flex flex-col gap-3">
            {earlier.map((n, i) => (
              <Folded key={i} node={n.result!} lines={3} />
            ))}
          </div>
        </Section>
      ) : null}
      {facts.brief ? (
        <Section label="Brief">
          <Folded node={facts.brief} lines={4} />
        </Section>
      ) : null}
    </div>
  );
}

/**
 * A subagent call's output, mostly its harness's boilerplate ("Async agent
 * launched…", its id, its output file): the first line, the rest on a click.
 */
function TaskOutput({ text, failed }: { text: string; failed: boolean }) {
  const [open, setOpen] = useState(false);
  const [first = "", ...rest] = text.split("\n");
  const more = rest.join("\n").trim();
  // The text stays passive, so it can be selected and copied; a small control beside it folds and unfolds it.
  return (
    <div className="flex flex-col items-start gap-0.5">
      <pre
        className={cn(
          "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
          failed ? STATE_COLOR.failed : "text-foreground/90",
        )}
      >
        {open ? text : first}
      </pre>
      {more ? (
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Fold the output" : "Show the rest of the output"}
          onClick={() => setOpen((value) => !value)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm px-0.5 font-mono text-xs leading-4 outline-none focus-visible:ring-1"
        >
          {open ? "less" : "…"}
        </button>
      ) : null}
    </div>
  );
}
