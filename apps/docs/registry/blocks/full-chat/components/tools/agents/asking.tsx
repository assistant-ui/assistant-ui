"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import { useState } from "react";
import { ApprovalCard } from "@/components/assistant-ui/elements/approval-card";
import {
  OptionList,
  type OptionListOption,
} from "@/components/assistant-ui/elements/option-list";
import {
  QuestionFlow,
  type QuestionFlowStep,
} from "@/components/assistant-ui/elements/question-flow";
import { RecommendationCard } from "@/components/assistant-ui/elements/recommendation-card";
import { ScheduleCard } from "@/components/assistant-ui/elements/schedule-card";
import {
  ghostButton,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import type {
  ApprovalAnswer,
  ApprovalInput,
  OptionsAnswer,
  OptionsInput,
  QuestionsAnswer,
  QuestionsInput,
  RecommendAnswer,
  RecommendInput,
  ScheduleAnswer,
  ScheduleInput,
} from "../../../lib/tools/agents";
import { Pending } from "./shared";

type RawOption = { id?: string; label?: string; description?: string };

function toOptions(raw: readonly (RawOption | undefined)[] | undefined) {
  return (raw ?? []).flatMap((option, index): OptionListOption[] =>
    option?.label
      ? [
          {
            id: option.id ?? String(index),
            label: option.label,
            description: option.description,
          },
        ]
      : [],
  );
}

const APPROVAL_RECEIPT: Record<ApprovalAnswer["decision"], string> = {
  approved: "Allowed once",
  always: "Always allowed",
  denied: "Denied",
};

export const RequestApproval: ToolCallMessagePartComponent<
  ApprovalInput,
  ApprovalAnswer
> = ({ args, result, status, addResult }) => {
  if (!args?.title) return <Pending label="Preparing a request" />;
  const answer = (decision: ApprovalAnswer["decision"]) => () =>
    addResult({ decision });
  const open = result === undefined && status.type === "requires-action";
  const details = (args.details ?? []).flatMap((detail) =>
    detail?.label && detail.value
      ? [{ label: detail.label, value: detail.value }]
      : [],
  );
  return (
    <ApprovalCard
      state={
        result === undefined
          ? "request"
          : result.decision === "denied"
            ? "denied"
            : "done"
      }
      title={args.title}
      subtitle={args.subtitle ?? ""}
      description={args.description}
      command={args.command}
      details={details}
      variant={args.destructive ? "destructive" : "default"}
      onAllowOnce={open ? answer("approved") : undefined}
      onAlwaysAllow={open ? answer("always") : undefined}
      onDeny={open ? answer("denied") : undefined}
      allowOnceLabel={args.destructive ? "Run it" : "Allow once"}
      statusLabel={result ? APPROVAL_RECEIPT[result.decision] : undefined}
    />
  );
};

export const AskOptions: ToolCallMessagePartComponent<
  OptionsInput,
  OptionsAnswer
> = ({ args, result, status, addResult }) => {
  const options = toOptions(args?.options);
  if (options.length === 0) return <Pending label="Gathering options" />;
  const open = result === undefined && status.type === "requires-action";
  return (
    <OptionList
      aria-label={args.question ?? "Options"}
      options={options}
      selectionMode={args.multiple ? "multiple" : "single"}
      maxSelections={args.maxSelections}
      choice={result?.picked.map((entry) => entry.id)}
      onConfirm={
        open
          ? (ids) =>
              addResult({
                picked: options
                  .filter((option) => ids.includes(option.id))
                  .map(({ id, label }) => ({ id, label })),
              })
          : undefined
      }
    />
  );
};

export const AskQuestions: ToolCallMessagePartComponent<
  QuestionsInput,
  QuestionsAnswer
> = ({ args, result, status, addResult }) => {
  const steps = (args?.questions ?? []).flatMap(
    (question, index): QuestionFlowStep[] => {
      const options = toOptions(question?.options);
      return question?.question && options.length > 0
        ? [
            {
              id: question.id ?? String(index),
              question: question.question,
              description: question.description,
              selectionMode: question.multiple ? "multiple" : "single",
              options,
            },
          ]
        : [];
    },
  );
  const open = result === undefined && status.type === "requires-action";
  if (
    steps.length === 0 ||
    (result === undefined && !open && status.type === "running")
  )
    return <Pending label="Writing questions" />;
  const choice = result
    ? Object.fromEntries(
        Object.entries(result.answers).map(([id, answer]) => [
          id,
          answer.picked,
        ]),
      )
    : undefined;
  return (
    <QuestionFlow
      steps={steps}
      choice={choice}
      onComplete={
        open
          ? (answers) =>
              addResult({
                answers: Object.fromEntries(
                  steps.map((step) => [
                    step.id,
                    { question: step.question, picked: answers[step.id] ?? [] },
                  ]),
                ),
              })
          : undefined
      }
    />
  );
};

const CONFIDENCE: Record<NonNullable<RecommendInput["confidence"]>, string> = {
  high: "high confidence",
  medium: "medium confidence",
  low: "low confidence",
};

export const Recommend: ToolCallMessagePartComponent<
  RecommendInput,
  RecommendAnswer
> = ({ args, result, status, addResult }) => {
  const [browsing, setBrowsing] = useState(false);
  if (!args?.question || !args.pick)
    return <Pending label="Weighing options" />;
  const open = result === undefined && status.type === "requires-action";
  const alternatives = (args.alternatives ?? []).filter(
    (alternative): alternative is string => Boolean(alternative),
  );
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <RecommendationCard
        state={result ? "accepted" : "idle"}
        question={args.question}
        confidenceLabel={CONFIDENCE[args.confidence ?? "medium"]}
        acceptedLabel={
          result?.accepted === false
            ? `Picked ${result.choice} instead`
            : `Going with ${result?.choice ?? args.pick}`
        }
        {...(open
          ? {
              onAccept: () =>
                addResult({ accepted: true, choice: args.pick ?? "" }),
            }
          : {})}
        {...(open && alternatives.length > 0
          ? { onAlternatives: () => setBrowsing((value) => !value) }
          : {})}
      >
        {`${args.pick}. ${args.recommendation ?? ""}`}
      </RecommendationCard>
      {open && browsing ? (
        <OptionList
          aria-label="Alternatives"
          options={alternatives.map((alternative) => ({
            id: alternative,
            label: alternative,
          }))}
          onConfirm={([choice]) => {
            if (choice) addResult({ accepted: false, choice });
          }}
        />
      ) : null}
    </div>
  );
};

export const ProposeSchedule: ToolCallMessagePartComponent<
  ScheduleInput,
  ScheduleAnswer
> = ({ args, result, status, addResult }) => {
  const [enabled, setEnabled] = useState(true);
  if (!args?.name) return <Pending label="Setting up a schedule" />;
  const open = result === undefined && status.type === "requires-action";
  const history = (args.history ?? []).flatMap((run, index) =>
    run?.at ? [{ id: String(index), at: run.at, ok: run.ok !== false }] : [],
  );
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <ScheduleCard
        name={args.name}
        cadence={args.cadence ?? ""}
        nextRun={args.nextRun ?? ""}
        enabled={result ? result.confirmed && result.enabled : enabled}
        history={history}
        {...(open ? { onToggle: () => setEnabled((value) => !value) } : {})}
      />
      {open ? (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => addResult({ confirmed: false, enabled })}
            className={cn(ghostButton, "h-8 px-3.5 text-xs font-medium")}
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => addResult({ confirmed: true, enabled })}
            className={cn(
              inkButton,
              "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
            )}
          >
            {enabled ? "Save schedule" : "Save paused"}
          </button>
        </div>
      ) : result ? (
        <p role="status" className={cn(mono, "text-muted-foreground px-1")}>
          {result.confirmed
            ? result.enabled
              ? "Saved"
              : "Saved, paused"
            : "Not saved"}
        </p>
      ) : null}
    </div>
  );
};
