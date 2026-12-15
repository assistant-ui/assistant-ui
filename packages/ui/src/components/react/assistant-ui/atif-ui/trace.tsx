"use client";

import {
  createContext,
  useContext,
  useId,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, ghostButton, mono } from "../elements/surfaces";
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
  type AtifLineage,
  type AtifTrajectoriesDocument,
  type OutputContentPart,
  type ReasoningContent as AtifReasoning,
  type Step,
  type TrajectoryWithSteps,
  type TruncationInfo,
} from "./atif";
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
  if (!value) throw new Error("AtifTrace parts render inside AtifTrace");
  return value;
};

const identity = (command: string) => command;

/**
 * Every turn of an ATIF trace: user and system messages, the agent's text,
 * thinking and actions in the order it produced them, and the trajectories
 * branching off it (subagents under the action that spawned them; retries,
 * rewinds and forks after the step they left from).
 */
export function AtifTrace({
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
        data-slot="atif-trace"
        className={cn("flex w-full flex-col gap-6", className)}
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

const STEP_PAGE = 100;

function Thread({ entry }: { entry: TrajectoryWithSteps }) {
  const { lineage } = useTrace();
  const [shown, setShown] = useState(STEP_PAGE);
  const steps = lineage.ownSteps.get(entry.trajectory_id) ?? entry.steps;
  const more = steps.length - shown;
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
    <ol className="flex min-w-0 flex-col gap-1.5">
      {steps.slice(0, shown).map((step, index) => (
        <li key={step.step_id ?? `i${index}`} className="flex flex-col gap-1.5">
          <StepView entry={entry} step={step} />
          {step.step_id === undefined
            ? null
            : after(step.step_id).map((child) => (
                <Branch key={child.trajectory_id} entry={child} />
              ))}
        </li>
      ))}
      {more > 0 ? (
        <li>
          <button
            type="button"
            onClick={() => setShown((value) => value + STEP_PAGE)}
            className={cn(ghostButton, "h-7 px-2 text-xs")}
          >
            {`Show ${Math.min(more, STEP_PAGE)} more of ${steps.length} steps`}
          </button>
        </li>
      ) : trailing.length > 0 ? (
        <li className="flex flex-col gap-1.5">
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
    trajectory.status,
    `${steps.length} ${steps.length === 1 ? "step" : "steps"}`,
    duration === undefined ? undefined : formatDuration(duration),
  ].filter((fact) => fact !== undefined);

  const [open, setOpen] = useState(false);

  return (
    <div data-slot="atif-trace-branch" className="ms-1.5 flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="text-muted-foreground hover:text-foreground/90 focus-visible:ring-foreground/20 flex w-full min-w-0 items-center gap-2 rounded-md py-1 text-start text-[13px] transition-colors outline-none focus-visible:ring-1"
      >
        <Chevron open={open} />
        <span className="text-foreground/90 shrink-0 font-medium">
          {(reason && ATIF_REASON_LABEL[reason]) ?? "Branch"}
        </span>
        <span className="min-w-0 truncate">{atifTrajectoryName(entry)}</span>
        <span className={cn(mono, "text-muted-foreground ms-auto shrink-0")}>
          {facts.join(" · ")}
        </span>
      </button>
      {open ? (
        <div className="border-border/70 mt-1 border-s ps-4">
          <Thread entry={entry} />
        </div>
      ) : null}
    </div>
  );
}

/** The disclosure mark of a row that opens: pointing down once open. */
function Chevron({ open }: { open: boolean }) {
  return (
    <ChevronRightIcon
      aria-hidden
      className={cn(
        "text-muted-foreground size-3 shrink-0 opacity-60 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        open && "rotate-90",
      )}
    />
  );
}

function StepView({ entry, step }: { entry: TrajectoryWithSteps; step: Step }) {
  const agent = entry.trajectory.agent;
  const duration =
    step.metrics?.duration_ms ?? atifDuration(step.start_time, step.end_time);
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
  // these go to its first action's duration as a hint, and show on their own
  // only when something about the call stands out.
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
    step.source === "user"
      ? "User"
      : step.source === "system"
        ? "System"
        : otherModel !== undefined || oddStop !== undefined
          ? (step.agent_name ?? agent?.name ?? "Agent")
          : undefined;
  const hint =
    step.source === "agent" && facts.length > 0
      ? `Model call: ${facts.join(" · ")}`
      : undefined;

  const actions = new Map(
    (step.actions ?? []).map((action) => [action.action_id, action]),
  );
  const placed = new Set<string>();
  const parts: ReactNode[] = (step.content ?? []).map((part, index) => {
    if (part.action_id !== undefined) {
      const action = actions.get(part.action_id);
      if (!action || placed.has(part.action_id)) return null;
      placed.add(part.action_id);
      return (
        <ActionView
          key={`a${index}`}
          entry={entry}
          action={action}
          hint={placed.size === 1 ? hint : undefined}
        />
      );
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
        <ActionView
          key={action.action_id}
          entry={entry}
          action={action}
          hint={placed.size === 1 ? hint : undefined}
        />,
      );
    }
  }

  return (
    <div
      data-slot="atif-trace-step"
      data-source={step.source}
      className={cn(
        "flex min-w-0 flex-col gap-1.5",
        step.source !== "agent" && "pb-1",
      )}
    >
      {label !== undefined ? (
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-foreground/90 text-[13px] font-medium">
            {label}
          </span>
          {facts.length > 0 ? (
            <span className={cn(mono, "text-muted-foreground tabular-nums")}>
              {facts.join(" · ")}
            </span>
          ) : null}
        </div>
      ) : null}
      {step.compaction ? (
        <div className={cn(mono, "text-muted-foreground")}>
          Context compacted
          {step.compaction.tokens_before !== undefined &&
          step.compaction.tokens_after !== undefined
            ? `: ${formatTokenCount(step.compaction.tokens_before)} → ${formatTokenCount(step.compaction.tokens_after)} tokens`
            : null}
        </div>
      ) : null}
      {step.compaction?.summary ? (
        <LongText text={step.compaction.summary} tone="muted" />
      ) : null}
      {parts}
      {step.error?.message ? <ErrorText>{step.error.message}</ErrorText> : null}
      {step.citations && step.citations.length > 0 ? (
        <ul className={cn(mono, "text-muted-foreground flex flex-col gap-0.5")}>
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
  // Drop blank lines around the text, but keep the first line's indent:
  // Markdown reads four leading spaces as a code block.
  const text = part.text?.replace(/^(?:[ \t]*\r?\n)+/, "").trimEnd();
  const body =
    part.text !== undefined ? (
      tone === "muted" ? (
        <LongText text={part.text} tone="muted" />
      ) : !text ? null : renderText ? (
        <div className="text-foreground min-w-0 pt-1.5 text-sm leading-relaxed break-words">
          {renderText(text)}
        </div>
      ) : (
        <p className="text-foreground pt-1.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {text}
        </p>
      )
    ) : part.data !== undefined ? (
      <LongText text={JSON.stringify(part.data, null, 2)} />
    ) : part.source !== undefined ? (
      <span
        className={cn(
          mono,
          field,
          "text-muted-foreground self-start rounded-md px-1.5 py-0.5",
        )}
      >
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
 * What the model thought, as an excerpt that opens in place. Thinking the
 * provider redacted (no text, or only a signature) has nothing to read and
 * shows nothing.
 */
function Thinking({ reasoning }: { reasoning: AtifReasoning }) {
  const [open, setOpen] = useState(false);
  const text = reasoning.text?.trim();
  if (!text) return null;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={reasoning.summarized ? "Thinking summary" : "Thinking"}
      onClick={() => setOpen((value) => !value)}
      className="text-muted-foreground hover:text-foreground/80 focus-visible:ring-foreground/20 rounded-md text-start text-[13px] leading-relaxed italic transition-colors outline-none focus-visible:ring-1"
    >
      <span
        className={cn(
          "block break-words whitespace-pre-wrap",
          !open && "line-clamp-2",
        )}
      >
        {text}
      </span>
    </button>
  );
}

const PREVIEW_OUTPUT_LINES = 2;

const textOf = (parts: readonly OutputContentPart[] | undefined) =>
  (parts ?? [])
    .map((part) => part.text)
    .filter((text) => text !== undefined)
    .map(stripAnsi)
    .join("\n");

/**
 * A tool call: what it did on one line (the agent's own description of it,
 * else its tool and subject), and under it its command on one line and the
 * first lines of what it answered. Opened, the whole call (a command laid
 * out by `formatCommand`) and its whole output.
 */
function ActionView({
  entry,
  action,
  hint,
}: {
  entry: TrajectoryWithSteps;
  action: Action;
  /** The facts of the model call that made this call, shown on hover. */
  hint?: string | undefined;
}) {
  const { lineage, formatCommand } = useTrace();
  const [open, setOpen] = useState(false);
  const shell = action.canonical?.shell_command;
  const diff = action.canonical?.file_write?.diff;
  const failed = atifActionFailed(action);
  const duration = atifDuration(action.start_time, action.end_time);
  const label = atifActionLabel(action, atifCwd(entry));
  const children =
    lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];

  const command = shell ? formatCommand(shell.command) : undefined;
  // Under a description, what it ran; under a tool's name, its subject is
  // already on the line.
  const ran =
    command ?? (label.description !== undefined ? label.subject : undefined);
  const output = textOf(action.output);
  const outputLines = (output || action.error?.message || "")
    .split("\n")
    .filter((line) => line.trim() !== "");
  const exit = shell?.exit_code;
  const args = Object.entries(action.arguments ?? {}).filter(
    ([key]) => key !== "description",
  );

  return (
    <div
      data-slot="atif-trace-action"
      data-status={
        failed
          ? "failed"
          : action.end_time !== undefined || outputLines.length > 0
            ? "done"
            : "pending"
      }
      className="flex min-w-0 flex-col"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="hover:bg-foreground/[0.03] focus-visible:ring-foreground/20 -mx-1.5 flex min-w-0 items-baseline gap-1.5 rounded-md px-1.5 py-0.5 text-start text-[13px] transition-colors outline-none focus-visible:ring-1"
      >
        <span className="translate-y-0.5">
          <Chevron open={open} />
        </span>
        <span className="min-w-0 flex-1 break-words">
          {label.description !== undefined ? (
            <span className="text-foreground/90">{label.description}</span>
          ) : (
            <>
              <span className="text-foreground/90 font-medium">
                {label.name}
              </span>
              {label.subject !== undefined && command === undefined
                ? " "
                : null}
              {label.subject !== undefined && command === undefined ? (
                <span className={cn(mono, "text-muted-foreground break-all")}>
                  {label.subject.split("\n", 1)[0]}
                </span>
              ) : null}
            </>
          )}
          {label.change !== undefined ? " " : null}
          {label.change !== undefined ? (
            <span
              className={cn(
                mono,
                "text-emerald-700 tabular-nums dark:text-emerald-400",
              )}
            >
              {label.change}
            </span>
          ) : null}
        </span>
        {failed ? (
          <span className="shrink-0 text-xs text-red-600 dark:text-red-400">
            {exit !== undefined && exit !== 0 ? `exit ${exit}` : "failed"}
          </span>
        ) : null}
        {duration !== undefined ? (
          <span
            title={hint}
            className={cn(mono, "text-muted-foreground shrink-0 tabular-nums")}
          >
            {formatDuration(duration)}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="border-border/70 ms-[5px] flex min-w-0 flex-col gap-2 border-s ps-3 pt-1 pb-2">
          {command !== undefined ? (
            <pre className="text-foreground/90 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
              {command}
            </pre>
          ) : diff !== undefined ? (
            <LongText text={diff} />
          ) : (
            args.map(([key, value]) => (
              <div key={key} className="flex min-w-0 flex-col gap-0.5">
                <span className={cn(mono, "text-muted-foreground")}>{key}</span>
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
          {output ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className={cn(mono, "text-muted-foreground")}>
                {exit !== undefined ? `Output, exit ${exit}` : "Output"}
              </span>
              <LongText text={output} tone="muted" />
              {(action.output ?? []).map((part, index) => (
                <Truncation key={index} fields={part.truncated_fields} />
              ))}
            </div>
          ) : null}
          {(action.output ?? [])
            .filter((part) => part.text === undefined)
            .map((part, index) => (
              <Part key={index} part={part} tone="plain" />
            ))}
          {action.error?.message ? (
            <ErrorText>{action.error.message}</ErrorText>
          ) : null}
          {action.approval ? (
            <p className={cn(mono, "text-muted-foreground")}>
              {action.approval.decision} by {action.approval.authority}
              {action.approval.reason ? `: ${action.approval.reason}` : ""}
            </p>
          ) : null}
          <Truncation fields={action.truncated_fields} />
        </div>
      ) : ran !== undefined || outputLines.length > 0 ? (
        <div
          aria-hidden
          onClick={() => setOpen(true)}
          className="border-border/70 ms-[5px] flex min-w-0 flex-col border-s ps-3 pb-1 font-mono text-[11px] leading-[1.6]"
        >
          {ran !== undefined ? (
            <span className="text-foreground/75 truncate whitespace-pre">
              {command !== undefined ? "$ " : ""}
              {(shell?.command ?? ran).replace(/\s*\n\s*/g, " ")}
            </span>
          ) : null}
          {outputLines.slice(0, PREVIEW_OUTPUT_LINES).map((line, index) => (
            <span
              key={`o${index}`}
              className={cn(
                "truncate whitespace-pre",
                failed
                  ? "text-red-600/80 dark:text-red-400/80"
                  : "text-muted-foreground",
              )}
            >
              {line}
            </span>
          ))}
        </div>
      ) : null}
      {children.map((child) => (
        <Branch key={child.trajectory_id} entry={child} />
      ))}
    </div>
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
          className={cn(ghostButton, "h-7 self-start px-2 text-xs")}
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
    <p className={cn(mono, "text-muted-foreground")}>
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
