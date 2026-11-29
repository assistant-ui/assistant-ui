"use client";

import {
  useAui,
  useAuiState,
  type ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import { useEffect, useState } from "react";
import { AgentCard } from "@/components/assistant-ui/elements/agent-card";
import { AgentHandoff } from "@/components/assistant-ui/elements/agent-handoff";
import { AgentStatus } from "@/components/assistant-ui/elements/agent-status";
import { ArtifactCard } from "@/components/assistant-ui/elements/artifact-card";
import { GuardrailNotice } from "@/components/assistant-ui/elements/guardrail-notice";
import { SpeakerIdentity } from "@/components/assistant-ui/elements/speaker-identity";
import { mono } from "@/components/assistant-ui/elements/surfaces";
import { TaskCard } from "@/components/assistant-ui/elements/task-card";
import { backgroundJobs, startBackgroundJob } from "../../../lib/background";
import { openCanvas } from "../../../lib/canvas";
import { useStore } from "../../../lib/store";
import type {
  BackgroundInput,
  BackgroundOutput,
  DeclineInput,
  DocumentInput,
  FindAgentInput,
  FindAgentOutput,
  HandoffInput,
  HandoffOutput,
  TurnsInput,
  TurnsOutput,
} from "../../../lib/tools/agents";
import { cn } from "@/lib/utils";
import { Pending, seconds, useNow } from "./shared";

export const HandOff: ToolCallMessagePartComponent<
  HandoffInput,
  HandoffOutput
> = ({ args, result, isError, status }) => {
  const [startedAt] = useState(() => Date.now());
  const working = result === undefined && !isError && status.type === "running";
  const now = useNow(working, 100);
  if (!args?.from || !args.to) return <Pending label="Handing off" />;
  return (
    <div className="flex w-full max-w-sm flex-col gap-2.5">
      <AgentHandoff
        from={args.from}
        to={args.to}
        reason={args.reason ?? ""}
        carried={(args.carried ?? []).filter((item): item is string =>
          Boolean(item),
        )}
        settled={!working}
      />
      <AgentStatus
        className="self-start"
        state={isError ? "failed" : working ? "working" : "done"}
        label={
          result?.status ??
          (isError ? `${args.to} stopped` : `${args.to} is working`)
        }
        elapsed={working ? seconds(now - startedAt) : result?.elapsed}
        trailing={null}
      />
    </div>
  );
};

export const AgentTurns: ToolCallMessagePartComponent<
  TurnsInput,
  TurnsOutput
> = ({ result }) => {
  if (!result) return <Pending label="Collecting the agents' notes" />;
  return <SpeakerIdentity turns={result.turns} />;
};

export const FindAgent: ToolCallMessagePartComponent<
  FindAgentInput,
  FindAgentOutput
> = ({ result }) => {
  const [connected, setConnected] = useState(false);
  if (!result) return <Pending label="Searching the agent directory" />;
  return (
    <AgentCard
      {...result}
      connected={connected}
      onConnect={() => setConnected(true)}
    />
  );
};

export const DeclineRequest: ToolCallMessagePartComponent<DeclineInput> = ({
  args,
}) => {
  const aui = useAui();
  if (!args?.title) return <Pending label="Reading the request" />;
  return (
    <GuardrailNotice
      title={args.title}
      explanation={args.explanation ?? ""}
      policy={args.policy ?? ""}
      alternatives={(args.alternatives ?? []).filter((item): item is string =>
        Boolean(item),
      )}
      onPick={(alternative) => aui.thread().append(alternative)}
    />
  );
};

export const DraftDocument: ToolCallMessagePartComponent<DocumentInput> = ({
  args,
  result,
  status,
  toolCallId,
}) => {
  const lines = (args?.lines ?? []).filter(
    (line): line is string => typeof line === "string",
  );
  const words = lines
    .map((line) => line.replace(/^# /, ""))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  const generating = result === undefined && status.type === "running";
  const title = args?.title ?? "Untitled";
  const open = () => {
    if (lines.length > 0)
      openCanvas({ id: toolCallId, title, lines, version: 1 });
  };
  return (
    <ArtifactCard
      role="button"
      tabIndex={0}
      aria-label={`Open ${title}`}
      className="cursor-pointer"
      title={title}
      meta={`Document · ${words} words`}
      generating={generating}
      words={words}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
    />
  );
};

export const RunInBackground: ToolCallMessagePartComponent<
  BackgroundInput,
  BackgroundOutput
> = ({ args, result, isError, toolCallId }) => {
  const threadId = useAuiState((s) => s.threads.mainThreadId);
  const job = useStore(backgroundJobs).find((entry) => entry.id === toolCallId);
  const title = args?.title ?? "Background task";

  useEffect(() => {
    if (!result) return;
    startBackgroundJob({
      id: toolCallId,
      title,
      durationMs: result.durationMs,
      summary: result.summary,
      threadId,
    });
  }, [result, title, toolCallId, threadId]);

  const ready = job?.collected === true;
  const now = useNow(job !== undefined && !ready, 500);
  const elapsedMs = job ? Math.min(now - job.startedAt, job.durationMs) : 0;
  const finished = job !== undefined && (ready || elapsedMs >= job.durationMs);
  const state =
    isError || job?.failed
      ? "failed"
      : finished
        ? "done"
        : job
          ? "working"
          : "waiting";
  const steps = (args?.steps ?? []).filter((step): step is string =>
    Boolean(step),
  );

  return (
    <TaskCard
      label={title}
      meta="background"
      state={state}
      elapsed={job ? seconds(elapsedMs) : undefined}
      result={
        state === "done"
          ? job?.collected
            ? "Collected from the Background inbox"
            : "Ready in your Background inbox"
          : state === "failed"
            ? "The job stopped before it finished"
            : undefined
      }
    >
      {steps.map((step) => (
        <span key={step} className={cn(mono, "text-muted-foreground")}>
          {step}
        </span>
      ))}
    </TaskCard>
  );
};
