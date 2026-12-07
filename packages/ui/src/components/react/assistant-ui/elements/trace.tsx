"use client";

import {
  createContext,
  useContext,
  useId,
  useMemo,
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  BotIcon,
  BrainIcon,
  ChevronRightIcon,
  CircleXIcon,
  FilePenLineIcon,
  FileTextIcon,
  FileXIcon,
  GitBranchIcon,
  GlobeIcon,
  PlugIcon,
  SearchIcon,
  TerminalIcon,
  WrenchIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { field, ghostButton, mono, ShimmerLabel } from "./surfaces";
import {
  ATIF_REASON_LABEL,
  atifActionFailed,
  atifActionKey,
  atifActionLabel,
  atifCwd,
  atifDuration,
  atifLineage,
  atifTokenSides,
  atifTrajectoryName,
  formatCostUsd,
  type Action,
  type AtifActionLabel,
  type AtifLineage,
  type AtifTrajectoriesDocument,
  type OutputContentPart,
  type ReasoningContent as AtifReasoning,
  type Step,
  type TrajectoryWithSteps,
  type TruncationInfo,
} from "../atif-ui/atif";
import { TerminalBlock } from "./terminal-block";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";

interface TraceContextValue {
  lineage: AtifLineage;
  formatCommand: (command: string) => string;
  renderText: ((text: string) => ReactNode) | undefined;
}

const TraceContext = createContext<TraceContextValue | null>(null);

const useTrace = () => {
  const value = useContext(TraceContext);
  if (!value) throw new Error("Trace parts render inside Trace");
  return value;
};

const identity = (command: string) => command;

/**
 * Every turn of an ATIF trace: user and system messages, the agent's text,
 * and its thinking and tool calls as dense lines that open in place, with the
 * trajectories branching off it (subagents under the action that spawned
 * them; retries, rewinds and forks after the step they left from).
 */
export function Trace({
  document,
  formatCommand = identity,
  renderText,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
  /**
   * Lays out a shell command before it is shown, in a block that keeps line
   * breaks. Agents write long one-liners; a formatter can break them up.
   */
  formatCommand?: (command: string) => string;
  /**
   * Draws what the person and the agent said, which is usually Markdown.
   * Without it, the text shows as written, line breaks kept.
   */
  renderText?: (text: string) => ReactNode;
}) {
  const lineage = useMemo(() => atifLineage(document), [document]);
  const context = useMemo(
    () => ({ lineage, formatCommand, renderText }),
    [lineage, formatCommand, renderText],
  );

  return (
    <TraceContext.Provider value={context}>
      <div
        data-slot="trace"
        className={cn("flex w-full min-w-0 flex-col gap-4", className)}
        {...props}
      >
        {lineage.roots.length === 0 ? (
          <p className="text-muted-foreground text-sm">No steps recorded.</p>
        ) : (
          lineage.roots.map((root) => (
            <Thread key={root.trajectory_id} entry={root} />
          ))
        )}
      </div>
    </TraceContext.Provider>
  );
}

type LineStatus = "running" | "error" | "pending" | undefined;

/**
 * One line of the trace that opens in place: an icon, a title, quiet facts
 * and a chevron that turns once open. Its panel hangs off a hairline under
 * the icon.
 */
function Line({
  icon: Icon,
  title,
  tail,
  description,
  status,
  label,
  defaultOpen = false,
  className,
  children,
}: {
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
  title: ReactNode;
  /** Words after the title that stay whole when the title is cut short. */
  tail?: ReactNode;
  description?: ReactNode;
  status?: LineStatus;
  label?: string;
  defaultOpen?: boolean;
  /** Sizes the line's text, for a line inside smaller text. */
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <div data-slot="trace-line" className="flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        data-status={status}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "group/line text-muted-foreground flex w-fit max-w-full min-w-0 items-center gap-2 text-start text-sm outline-none",
          "hover:text-foreground focus-visible:text-foreground transition-colors duration-100 focus-visible:underline focus-visible:underline-offset-4",
          "data-[status=error]:text-red-600 dark:data-[status=error]:text-red-400",
          "data-[status=pending]:opacity-60",
          className,
        )}
      >
        {Icon ? (
          <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
        ) : null}
        <ShimmerLabel
          active={status === "running"}
          className="min-w-0 truncate"
        >
          {title}
        </ShimmerLabel>
        {tail !== undefined ? (
          <>
            {" "}
            <span className="-ms-1 shrink-0">{tail}</span>
          </>
        ) : null}
        {description !== undefined ? (
          <>
            {" "}
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {description}
            </span>
          </>
        ) : null}
        <ChevronRightIcon
          aria-hidden
          strokeWidth={1.5}
          className="-ms-1 size-4 shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.4,0,0.2,1)] group-aria-expanded/line:rotate-90 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-aria-expanded/line:-rotate-90"
        />
      </button>
      {open ? (
        <div
          id={id}
          className="fade-in slide-in-from-top-1 animate-in border-border text-muted-foreground ms-1.5 mt-2 mb-1 flex min-w-0 flex-col gap-2.5 border-s ps-4 pe-1 text-sm break-words duration-200 motion-reduce:animate-none"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Thread({ entry }: { entry: TrajectoryWithSteps }) {
  const { lineage } = useTrace();
  const steps = lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const children = lineage.byTrajectory.get(entry.trajectory_id) ?? [];
  const stepIds = new Set(steps.map((step) => step.step_id));
  const after = (stepId: number | undefined) =>
    children.filter((child) => child.trajectory.parent_step_id === stepId);
  const trailing = children.filter(
    (child) => !stepIds.has(child.trajectory.parent_step_id),
  );

  if (steps.length === 0 && trailing.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        {entry.trajectory.status === "running"
          ? "No steps yet."
          : "No steps recorded."}
      </p>
    );
  }

  return (
    <ol className="flex min-w-0 flex-col gap-4">
      {steps.map((step, index) => (
        <li key={step.step_id ?? `i${index}`} className="flex flex-col gap-2">
          <StepView entry={entry} step={step} />
          {step.step_id === undefined
            ? null
            : after(step.step_id).map((child) => (
                <Branch key={child.trajectory_id} entry={child} />
              ))}
        </li>
      ))}
      {trailing.length > 0 ? (
        <li className="flex flex-col gap-2">
          {trailing.map((child) => (
            <Branch key={child.trajectory_id} entry={child} />
          ))}
        </li>
      ) : null}
    </ol>
  );
}

function Branch({ entry }: { entry: TrajectoryWithSteps }) {
  const { lineage } = useTrace();
  const { trajectory } = entry;
  const steps = lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const reason = trajectory.parent_reason;
  const duration = atifDuration(
    trajectory.start_time ?? steps[0]?.start_time,
    trajectory.end_time ?? steps.at(-1)?.end_time,
  );
  const facts = [
    trajectory.status === "completed" ? undefined : trajectory.status,
    `${steps.length} ${steps.length === 1 ? "step" : "steps"}`,
    duration === undefined ? undefined : formatDuration(duration),
  ].filter((fact) => fact !== undefined);
  const subagent = reason === undefined || reason === "subagent";

  return (
    <div data-slot="trace-branch" className="flex min-w-0 flex-col">
      <Line
        icon={subagent ? BotIcon : GitBranchIcon}
        title={
          <>
            <span className="text-foreground/90">
              {(reason && ATIF_REASON_LABEL[reason]) ?? "Branch"}
            </span>{" "}
            {atifTrajectoryName(entry)}
          </>
        }
        description={facts.join(" · ")}
        status={
          trajectory.status === "running"
            ? "running"
            : trajectory.status === "failed"
              ? "error"
              : trajectory.status === "cancelled"
                ? "pending"
                : undefined
        }
      >
        <Thread entry={entry} />
      </Line>
    </div>
  );
}

function StepView({ entry, step }: { entry: TrajectoryWithSteps; step: Step }) {
  const agent = entry.trajectory.agent;
  const duration = atifDuration(step.start_time, step.end_time);
  const metrics = step.metrics;
  const otherModel =
    step.model?.name !== undefined && step.model.name !== agent?.model?.name
      ? step.model.name
      : undefined;
  const oddStop =
    step.stop_reason !== undefined &&
    step.stop_reason !== "completed" &&
    step.stop_reason !== "tools"
      ? step.stop_reason
      : undefined;
  // The model call's own facts. An agent step's actions say what it did, so
  // these show on their own only when something about the call stands out.
  const facts = [
    otherModel,
    atifTokenSides(metrics?.input_tokens, metrics?.output_tokens),
    metrics?.cost_usd === undefined
      ? undefined
      : formatCostUsd(metrics.cost_usd),
    duration ? formatDuration(duration) : undefined,
    oddStop,
  ].filter((fact) => fact !== undefined);
  const label =
    step.source === "system"
      ? "System"
      : step.source === "agent" &&
          (otherModel !== undefined || oddStop !== undefined)
        ? (step.agent_name ?? agent?.name ?? "Agent")
        : undefined;
  const said = step.source === "user" || step.source === "system";

  const actions = new Map(
    (step.actions ?? []).map((action) => [action.action_id, action]),
  );
  const placed = new Set<string>();
  const parts: ReactNode[] = (step.content ?? []).map((part, index) => {
    if (part.action_id !== undefined) {
      const action = actions.get(part.action_id);
      if (!action || placed.has(part.action_id)) return null;
      placed.add(part.action_id);
      return <ActionView key={`a${index}`} entry={entry} action={action} />;
    }
    return (
      <Part
        key={`p${index}`}
        part={part}
        tone={step.source === "system" ? "muted" : "plain"}
      />
    );
  });
  for (const action of step.actions ?? []) {
    if (!placed.has(action.action_id)) {
      placed.add(action.action_id);
      parts.push(
        <ActionView key={action.action_id} entry={entry} action={action} />,
      );
    }
  }

  return (
    <div
      data-slot="trace-step"
      data-source={step.source}
      className={cn(
        "flex min-w-0 flex-col gap-2",
        said && cn(field, "rounded-xl px-3.5 py-2.5"),
      )}
    >
      {label !== undefined ? (
        <div className="text-muted-foreground flex min-w-0 flex-wrap items-baseline gap-x-2 text-xs">
          <span className="font-medium">{label}</span>
          {facts.length > 0 ? (
            <span className="tabular-nums">{facts.join(" · ")}</span>
          ) : null}
        </div>
      ) : null}
      {step.compaction ? (
        <p className="text-muted-foreground text-sm">
          Context compacted
          {step.compaction.tokens_before !== undefined &&
          step.compaction.tokens_after !== undefined
            ? `: ${formatTokenCount(step.compaction.tokens_before)} → ${formatTokenCount(step.compaction.tokens_after)} tokens`
            : null}
        </p>
      ) : null}
      {step.compaction?.summary ? (
        <LongText text={step.compaction.summary} tone="muted" />
      ) : null}
      {parts}
      {step.error?.message ? <Failure text={step.error.message} /> : null}
      {step.citations && step.citations.length > 0 ? (
        <ul className="text-muted-foreground flex flex-col gap-1 text-sm">
          {step.citations.map((citation, index) => (
            <li key={index} className="truncate">
              {citation.title ?? citation.uri}
            </li>
          ))}
        </ul>
      ) : null}
      <Truncation fields={step.truncated_fields} />
    </div>
  );
}

function Part({
  part,
  tone,
}: {
  part: OutputContentPart;
  tone: "plain" | "muted";
}) {
  const { renderText } = useTrace();
  if (part.reasoning) return <Thinking reasoning={part.reasoning} />;
  const body =
    part.text !== undefined ? (
      tone === "muted" ? (
        <LongText text={part.text} tone="muted" />
      ) : part.text.trim() === "" ? null : renderText ? (
        <div className="text-foreground min-w-0 text-sm leading-relaxed break-words">
          {renderText(part.text.trim())}
        </div>
      ) : (
        <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-wrap">
          {part.text.trim()}
        </p>
      )
    ) : part.data !== undefined ? (
      <LongText text={JSON.stringify(part.data, null, 2)} />
    ) : part.source !== undefined ? (
      <span className="text-muted-foreground text-sm">
        {[part.type, part.source.media_type, part.source.filename]
          .filter((fact) => fact !== undefined)
          .join(" · ")}
      </span>
    ) : null;
  return (
    <>
      {body}
      <Truncation fields={part.truncated_fields} />
    </>
  );
}

/**
 * What the model thought, as a line that opens to the text. Thinking the
 * provider redacted (no text, or only a signature) has nothing to read and
 * shows nothing.
 */
function Thinking({ reasoning }: { reasoning: AtifReasoning }) {
  const text = reasoning.text?.trim();
  if (!text) return null;
  const title = reasoning.summarized ? "Thinking summary" : "Thinking";
  return (
    <Line icon={BrainIcon} title={title} label={title}>
      <p className="leading-relaxed whitespace-pre-wrap">{text}</p>
    </Line>
  );
}

const textOf = (parts: readonly OutputContentPart[] | undefined) =>
  (parts ?? [])
    .map((part) => part.text)
    .filter((text) => text !== undefined)
    .map(stripAnsi)
    .join("\n");

/** The icon of a tool call, by what it did. */
function actionIcon(action: Action) {
  const canonical = action.canonical;
  if (canonical?.shell_command) return TerminalIcon;
  if (canonical?.subagent) return BotIcon;
  if (canonical?.file_read) return FileTextIcon;
  if (canonical?.file_write) return FilePenLineIcon;
  if (canonical?.file_delete) return FileXIcon;
  if (canonical?.file_search || canonical?.search) return SearchIcon;
  if (canonical?.web_fetch) return GlobeIcon;
  if (canonical?.mcp) return PlugIcon;
  return WrenchIcon;
}

/**
 * A tool call as one line: what it did (the agent's own description of it,
 * else its tool and subject). Opened, the whole call (a command laid out by
 * `formatCommand`) and its whole output, hanging off a hairline.
 */
function ActionView({
  entry,
  action,
}: {
  entry: TrajectoryWithSteps;
  action: Action;
}) {
  const { lineage, formatCommand } = useTrace();
  const shell = action.canonical?.shell_command;
  const diff = action.canonical?.file_write?.diff;
  const failed = atifActionFailed(action);
  const duration = atifDuration(action.start_time, action.end_time);
  const label = atifActionLabel(action, atifCwd(entry));
  const children =
    lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];

  const output = textOf(action.output);
  const exit = shell?.exit_code;
  const done =
    action.end_time !== undefined ||
    output !== "" ||
    exit !== undefined ||
    entry.trajectory.status !== "running";
  const denied = action.approval?.decision === "rejected";
  const status: ToolStatus = denied
    ? "denied"
    : failed
      ? "error"
      : done
        ? "done"
        : "running";
  const args = Object.entries(action.arguments ?? {}).filter(
    ([key]) => key !== "description",
  );
  const errorText = action.error?.message ?? (failed ? output : undefined);
  const stack = errorText ? parseStackTrace(errorText) : undefined;

  return (
    <div
      data-slot="trace-action"
      data-status={failed ? "failed" : done ? "done" : "pending"}
      className="flex min-w-0 flex-col gap-2"
    >
      <Line
        icon={actionIcon(action)}
        {...actionSentence(action, label, status)}
        description={
          duration === undefined ? undefined : formatDuration(duration)
        }
        status={
          status === "error"
            ? "error"
            : status === "running"
              ? "running"
              : status === "denied"
                ? "pending"
                : undefined
        }
        defaultOpen={status === "error"}
      >
        {shell ? (
          <TerminalBlock
            command={formatCommand(shell.command)}
            lines={output === "" ? [] : output.split("\n")}
            visibleCount={Number.POSITIVE_INFINITY}
            done={done}
            exitCode={exit}
            maxCollapsedLines={COLLAPSED_LINES}
            className="max-w-full"
          />
        ) : (
          <>
            {diff !== undefined ? (
              <LongText text={diff} />
            ) : (
              args.map(([key, value]) => (
                <div key={key} className="flex min-w-0 flex-col gap-0.5">
                  <span className={cn(mono, "text-muted-foreground")}>
                    {key}
                  </span>
                  <LongText
                    text={
                      typeof value === "string"
                        ? value
                        : JSON.stringify(value, null, 2)
                    }
                  />
                </div>
              ))
            )}
            {output && !(failed && stack && stack.frames.length > 0) ? (
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className={cn(mono, "text-muted-foreground")}>
                  Output
                </span>
                <LongText text={output} tone="muted" />
              </div>
            ) : null}
          </>
        )}
        {(action.output ?? []).map((part, index) => (
          <Truncation key={index} fields={part.truncated_fields} />
        ))}
        {(action.output ?? [])
          .filter((part) => part.text === undefined)
          .map((part, index) => (
            <Part key={index} part={part} tone="plain" />
          ))}
        {action.error?.message ? (
          <Failure text={action.error.message} />
        ) : failed && !shell && stack && stack.frames.length > 0 ? (
          <Failure text={output} />
        ) : null}
        {action.approval ? (
          <p className="text-muted-foreground text-sm">
            {action.approval.decision} by {action.approval.authority}
            {action.approval.reason ? `: ${action.approval.reason}` : ""}
          </p>
        ) : null}
        <Truncation fields={action.truncated_fields} />
      </Line>
      {children.length > 0 ? (
        <div className="ms-6 flex flex-col gap-2">
          {children.map((child) => (
            <Branch key={child.trajectory_id} entry={child} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

type ToolStatus = "running" | "done" | "error" | "denied";

/** `get_weather` → "get weather". */
const toolWords = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();

/** A command on one line, without the `cd somewhere &&` an agent puts first. */
const shortCommand = (command: string) =>
  command
    .replace(/\s*\n\s*/g, " ")
    .replace(/^cd\s+\S+\s*&&\s*/, "")
    .trim();

/**
 * What a call did, as a sentence: "Running pnpm test", "Ran pnpm test",
 * "pnpm lint exited with code 1", "Failed to run…", "Denied…". A call the
 * agent described, or a file tool whose name is already its verb, keeps
 * those words.
 */
function actionSentence(
  action: Action,
  label: AtifActionLabel,
  status: ToolStatus,
): { title: ReactNode; tail?: ReactNode } {
  const shell = action.canonical?.shell_command;
  const named =
    label.description !== undefined || action.canonical !== undefined;
  const what = shell ? (
    <span className="font-mono text-[13px]">{shortCommand(shell.command)}</span>
  ) : label.description !== undefined ? (
    label.description
  ) : (
    <>
      {named ? label.name : toolWords(label.name)}
      {label.subject !== undefined ? (
        <>
          {" "}
          <span className="text-muted-foreground/80">
            {label.subject.split("\n", 1)[0]}
          </span>
        </>
      ) : null}
      {label.change !== undefined ? (
        <>
          {" "}
          <span className="text-emerald-700 tabular-nums dark:text-emerald-400">
            {label.change}
          </span>
        </>
      ) : null}
    </>
  );
  const exit = shell?.exit_code;

  const verb = shell || !named;
  if (status === "denied") return { title: <>Denied {what}</> };
  if (status === "error")
    return shell && exit !== undefined && exit !== 0
      ? { title: what, tail: `exited with code ${exit}` }
      : { title: <>Failed to run {what}</> };
  if (status === "running") return { title: verb ? <>Running {what}</> : what };
  return { title: verb ? <>Ran {what}</> : what };
}

type StackFrame = {
  raw: string;
  name?: string | undefined;
  place?: string | undefined;
  /** From node_modules or Node itself. */
  framework: boolean;
};

/** An error's type, message and the frames it went through. */
function parseStackTrace(text: string) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const first = lines.findIndex((line) => line.startsWith("at "));
  const head = (first === -1 ? lines : lines.slice(0, first)).join("\n");
  const named = /^([A-Za-z_$][\w.$]*):\s*([\s\S]*)$/.exec(head);
  const frames = (first === -1 ? [] : lines.slice(first))
    .filter((line) => line.startsWith("at "))
    .map((line): StackFrame => {
      const raw = line.replace(/^at\s+/, "");
      const match = /^(?:(.+?)\s+\()?(.+?:\d+(?::\d+)?)\)?$/.exec(raw);
      const place = match?.[2]?.replace(/^file:\/\//, "");
      return {
        raw,
        name: match ? match[1] : raw,
        place,
        framework: /(^|\/)node_modules\/|^node:|^internal\//.test(place ?? raw),
      };
    });
  return { type: named?.[1], message: named ? named[2]! : head, frames };
}

/**
 * Why something failed. With a stack, one red line ("Failed: TypeError: …")
 * that opens to the whole message and its frames, the app's own in full ink
 * and runs of framework frames folded into one line; without, the message.
 */
function Failure({ text }: { text: string }) {
  const { type, message, frames } = parseStackTrace(stripAnsi(text));
  if (frames.length === 0) return <ErrorText>{text}</ErrorText>;

  const rows: (StackFrame | StackFrame[])[] = [];
  for (const frame of frames) {
    const last = rows.at(-1);
    if (!frame.framework) rows.push(frame);
    else if (Array.isArray(last)) last.push(frame);
    else rows.push([frame]);
  }

  return (
    <div data-slot="trace-stack" className="flex min-w-0 flex-col">
      <Line
        icon={CircleXIcon}
        status="error"
        title={
          <>
            Failed: {type ? `${type}: ` : null}
            {message.split("\n", 1)[0]}
          </>
        }
      >
        <div
          dir="ltr"
          className="border-border/60 flex min-w-0 flex-col gap-2 rounded-lg border p-2.5 font-mono text-xs leading-relaxed"
        >
          <p className="text-start break-words whitespace-pre-wrap text-red-600 dark:text-red-400">
            {type ? `${type}: ` : null}
            {message}
          </p>
          <ol className="flex min-w-0 flex-col">
            {rows.map((row, index) =>
              Array.isArray(row) ? (
                <li key={index}>
                  <Line
                    className="font-mono text-xs"
                    title={`${row.length} framework ${row.length === 1 ? "frame" : "frames"}`}
                  >
                    <ol className="flex flex-col font-mono text-xs">
                      {row.map((frame, each) => (
                        <FrameRow key={each} frame={frame} />
                      ))}
                    </ol>
                  </Line>
                </li>
              ) : (
                <FrameRow key={index} frame={row} />
              ),
            )}
          </ol>
        </div>
      </Line>
    </div>
  );
}

function FrameRow({ frame }: { frame: StackFrame }) {
  const own = !frame.framework;
  return (
    <li
      data-framework={frame.framework || undefined}
      className="text-muted-foreground flex min-w-0 flex-wrap gap-x-2 text-start"
    >
      {frame.name ? (
        <span className={cn("break-all", own && "text-foreground")}>
          {frame.name}
        </span>
      ) : null}
      {frame.place ? (
        <span
          className={cn("break-all", own && !frame.name && "text-foreground")}
        >
          {frame.place}
        </span>
      ) : null}
    </li>
  );
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm break-words text-red-600 dark:text-red-400">
      {children}
    </p>
  );
}

const ANSI_ESCAPE = new RegExp(
  `${String.fromCharCode(27)}\\[[0-?]*[ -/]*[@-~]`,
  "g",
);

const stripAnsi = (text: string) => text.replace(ANSI_ESCAPE, "");

const COLLAPSED_LINES = 12;
const COLLAPSED_CHARS = 2_000;

/** Text that shows its first lines and opens the rest on request. */
function LongText({
  text,
  tone = "plain",
}: {
  text: string;
  tone?: "plain" | "muted";
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const lines = text.split("\n");
  const preview = lines
    .slice(0, COLLAPSED_LINES)
    .join("\n")
    .slice(0, COLLAPSED_CHARS);
  const long = preview.length < text.length;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <pre
        id={id}
        className={cn(
          "font-mono text-xs leading-relaxed break-words whitespace-pre-wrap",
          tone === "muted" ? "text-muted-foreground" : "text-foreground/90",
        )}
      >
        {long && !expanded ? `${preview}…` : text}
      </pre>
      {long ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className={cn(ghostButton, "-ms-2 h-7 self-start px-2 text-xs")}
        >
          {expanded
            ? "Show less"
            : lines.length > COLLAPSED_LINES
              ? `Show all ${lines.length} lines`
              : "Show all"}
        </button>
      ) : null}
    </div>
  );
}

const formatBytes = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Says which fields the producer cut short, and how long they were. */
function Truncation({
  fields,
}: {
  fields: Record<string, TruncationInfo> | undefined;
}) {
  const entries = Object.entries(fields ?? {});
  if (entries.length === 0) return null;
  return (
    <p className="text-muted-foreground text-xs">
      {entries
        .map(([path, info]) =>
          info.original_bytes === undefined
            ? `${path} truncated`
            : `${path} truncated from ${formatBytes(info.original_bytes)}`,
        )
        .join(" · ")}
    </p>
  );
}
