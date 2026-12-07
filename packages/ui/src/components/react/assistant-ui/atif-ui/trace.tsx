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
import { CheckIcon, ChevronRightIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CollapsibleRoot as Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../elements/collapsible-root";
import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "../elements/reasoning";
import { collapsePanel, field, ghostButton, mono } from "../elements/surfaces";
import {
  ATIF_REASON_LABEL,
  atifActionFailed,
  atifActionKey,
  atifActionSummary,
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
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
  /**
   * Lays out a shell command before it is shown, in a block that keeps line
   * breaks. Agents write long one-liners; a formatter can break them up.
   */
  formatCommand?: (command: string) => string;
}) {
  const lineage = useMemo(() => atifLineage(document), [document]);
  const context = useMemo(
    () => ({ lineage, formatCommand }),
    [lineage, formatCommand],
  );

  return (
    <TraceContext.Provider value={context}>
      <div
        data-slot="atif-trace"
        className={cn("flex w-full flex-col gap-8", className)}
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
    <ol className="flex min-w-0 flex-col gap-5">
      {steps.map((step, index) => (
        <li key={step.step_id ?? `i${index}`} className="flex flex-col gap-3">
          <StepView entry={entry} step={step} />
          {step.step_id === undefined
            ? null
            : after(step.step_id).map((child) => (
                <Branch key={child.trajectory_id} entry={child} />
              ))}
        </li>
      ))}
      {trailing.length > 0 ? (
        <li className="flex flex-col gap-3">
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

  return (
    <Collapsible data-slot="atif-trace-branch" className="ms-1.5">
      <CollapsibleTrigger className={triggerClass}>
        <Chevron />
        <span className="text-foreground/90 shrink-0 font-medium">
          {(reason && ATIF_REASON_LABEL[reason]) ?? "Branch"}
        </span>
        <span className="min-w-0 truncate">{atifTrajectoryName(entry)}</span>
        <span className={cn(mono, "text-muted-foreground ms-auto shrink-0")}>
          {facts.join(" · ")}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className={cn(collapsePanel, "outline-none")}>
        <div className="border-border/70 mt-2 border-s ps-4">
          <Thread entry={entry} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

const triggerClass =
  "group/trigger text-muted-foreground hover:text-foreground/90 flex w-full min-w-0 items-center gap-2 rounded-md py-1 text-[13px] text-start transition-colors outline-none focus-visible:ring-1 focus-visible:ring-foreground/20";

function Chevron() {
  return (
    <ChevronRightIcon
      aria-hidden
      className="size-3.5 shrink-0 opacity-60 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-open/trigger:rotate-90 group-data-panel-open/trigger:rotate-90 motion-reduce:transition-none"
    />
  );
}

function StepView({ entry, step }: { entry: TrajectoryWithSteps; step: Step }) {
  const agent = entry.trajectory.agent;
  const label =
    step.source === "user"
      ? "User"
      : step.source === "system"
        ? "System"
        : (step.agent_name ?? agent?.name ?? "Agent");
  const duration = atifDuration(step.start_time, step.end_time);
  const metrics = step.metrics;
  const meta = [
    step.model?.name !== undefined && step.model.name !== agent?.model?.name
      ? step.model.name
      : undefined,
    atifTokenSides(metrics?.input_tokens, metrics?.output_tokens),
    metrics?.cost_usd === undefined
      ? undefined
      : formatCostUsd(metrics.cost_usd),
    duration ? formatDuration(duration) : undefined,
    step.stop_reason !== undefined &&
    step.stop_reason !== "completed" &&
    step.stop_reason !== "tools"
      ? step.stop_reason
      : undefined,
  ].filter((fact) => fact !== undefined);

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
      parts.push(
        <ActionView key={action.action_id} entry={entry} action={action} />,
      );
    }
  }

  return (
    <div
      data-slot="atif-trace-step"
      data-source={step.source}
      className="flex min-w-0 flex-col gap-2"
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="text-foreground/90 text-[13px] font-medium">
          {label}
        </span>
        {meta.length > 0 ? (
          <span className={cn(mono, "text-muted-foreground tabular-nums")}>
            {meta.join(" · ")}
          </span>
        ) : null}
      </div>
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
  if (part.reasoning) return <Thinking reasoning={part.reasoning} />;
  const body =
    part.text !== undefined ? (
      tone === "muted" ? (
        <LongText text={part.text} tone="muted" />
      ) : (
        <p className="text-foreground/90 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {part.text}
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

function Thinking({ reasoning }: { reasoning: AtifReasoning }) {
  const label =
    reasoning.text === undefined
      ? "Redacted thinking"
      : reasoning.summarized
        ? "Thinking summary"
        : "Thinking";
  return (
    <ReasoningRoot variant="ghost" className="mb-0">
      <ReasoningTrigger label={label} />
      <ReasoningContent>
        <ReasoningText>
          {reasoning.text ? (
            <p className="break-words whitespace-pre-wrap">{reasoning.text}</p>
          ) : null}
          {reasoning.signature ? (
            <p className={cn(mono, "flex min-w-0 gap-1.5")}>
              <span className="shrink-0">signature</span>
              <span className="text-muted-foreground/70 min-w-0 truncate">
                {reasoning.signature}
              </span>
            </p>
          ) : null}
        </ReasoningText>
      </ReasoningContent>
    </ReasoningRoot>
  );
}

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
  const finished =
    failed || action.end_time !== undefined || (action.output ?? []).length > 0;
  const duration = atifDuration(action.start_time, action.end_time);
  const summary = atifActionSummary(action);
  const children =
    lineage.byAction.get(
      atifActionKey(entry.trajectory_id, action.action_id),
    ) ?? [];

  return (
    <div
      data-slot="atif-trace-action"
      data-status={failed ? "failed" : finished ? "done" : "pending"}
      className="flex min-w-0 flex-col gap-2"
    >
      <Collapsible>
        <CollapsibleTrigger className={triggerClass}>
          <Chevron />
          <span className="text-foreground/90 shrink-0 font-medium">
            {action.name ?? action.type ?? "action"}
          </span>
          {summary !== undefined ? (
            <span
              className={cn(
                mono,
                "bg-foreground/[0.06] text-foreground/70 min-w-0 truncate rounded-md px-1.5 py-0.5",
              )}
            >
              {summary}
            </span>
          ) : null}
          <span className="ms-auto flex shrink-0 items-center gap-1.5">
            {duration !== undefined ? (
              <span className={cn(mono, "text-muted-foreground tabular-nums")}>
                {formatDuration(duration)}
              </span>
            ) : null}
            {failed ? (
              <XIcon
                role="img"
                aria-label="Failed"
                className="size-3.5 text-red-500"
              />
            ) : finished ? (
              <CheckIcon
                role="img"
                aria-label="Done"
                className="size-3.5 text-emerald-500"
              />
            ) : null}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className={cn(collapsePanel, "outline-none")}>
          <div
            className={cn(
              field,
              "mt-1.5 flex min-w-0 flex-col gap-3 rounded-xl px-3.5 py-3",
            )}
          >
            {shell ? (
              <Section
                label={shell.cwd ? `Command in ${shell.cwd}` : "Command"}
              >
                <pre className="text-foreground/90 font-mono text-xs break-words whitespace-pre-wrap">
                  {formatCommand(shell.command)}
                </pre>
              </Section>
            ) : diff !== undefined ? (
              <Section label="Diff">
                <LongText text={diff} />
              </Section>
            ) : action.arguments !== undefined ? (
              <Section label="Arguments">
                <LongText text={JSON.stringify(action.arguments, null, 2)} />
              </Section>
            ) : null}
            {(action.output ?? []).length > 0 ? (
              <Section
                label={
                  shell?.exit_code !== undefined
                    ? `Output, exit ${shell.exit_code}`
                    : "Output"
                }
              >
                {(action.output ?? []).map((part, index) =>
                  part.text !== undefined ? (
                    <div key={index}>
                      <LongText text={stripAnsi(part.text)} />
                      <Truncation fields={part.truncated_fields} />
                    </div>
                  ) : (
                    <Part key={index} part={part} tone="plain" />
                  ),
                )}
              </Section>
            ) : null}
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
        </CollapsibleContent>
      </Collapsible>
      {children.map((child) => (
        <Branch key={child.trajectory_id} entry={child} />
      ))}
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={cn(mono, "text-muted-foreground")}>{label}</p>
      {children}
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
