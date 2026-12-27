"use client";

import {
  useCallback,
  useId,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { useIsomorphicLayoutEffect } from "../utils/useIsomorphicLayoutEffect";
import { cn } from "@/lib/utils";
import { OptionList, type OptionListOption } from "./option-list";
import { ghostButton, mono, paper } from "./surfaces";
import { useReceiptFocus } from "./receipt-focus";

export interface QuestionFlowStep {
  id: string;
  question: string;
  description?: string | undefined;
  options: readonly OptionListOption[];
  selectionMode?: "single" | "multiple" | undefined;
  minSelections?: number | undefined;
  maxSelections?: number | undefined;
}

export interface QuestionFlowProps extends Omit<
  ComponentProps<"div">,
  "children" | "defaultValue" | "onSubmit"
> {
  steps: readonly QuestionFlowStep[];
  defaultValue?: Readonly<Record<string, readonly string[]>> | undefined;
  onComplete?:
    | ((answers: Record<string, string[]>) => void | Promise<void>)
    | undefined;
  completeLabel?: string | undefined;
  choice?: Readonly<Record<string, readonly string[]>> | undefined;
}

const answerFor = (
  values: Readonly<Record<string, readonly string[]>>,
  id: string,
) => (Object.hasOwn(values, id) ? values[id] : undefined);

export function QuestionFlow({
  steps,
  defaultValue,
  onComplete,
  completeLabel = "Submit",
  choice,
  className,
  ...props
}: QuestionFlowProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      Object.entries(defaultValue ?? {}).map(([id, ids]) => [id, [...ids]]),
    ),
  );
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [confirmedAnswers, setConfirmedAnswers] = useState<
    Record<string, string[]> | undefined
  >();
  const [isCompleting, setIsCompleting] = useState(false);
  const questionPrefix = useId();
  const optionListRef = useRef<HTMLDivElement>(null);
  const { receiptRef, focusHandlers } = useReceiptFocus<HTMLDivElement>(props);
  const forwardedRef = props.ref;
  const setReceiptRef = useCallback(
    (node: HTMLDivElement | null) => {
      receiptRef.current = node;
      if (typeof forwardedRef === "function") return forwardedRef(node);
      if (forwardedRef && typeof forwardedRef === "object")
        (forwardedRef as { current: HTMLDivElement | null }).current = node;
      return undefined;
    },
    [forwardedRef, receiptRef],
  );
  const currentIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[currentIndex];
  const previousStepId = useRef(currentStep?.id);

  useIsomorphicLayoutEffect(() => {
    if (previousStepId.current === currentStep?.id) return;
    previousStepId.current = currentStep?.id;
    optionListRef.current
      ?.querySelector<HTMLButtonElement>(
        'button:not([disabled]):not([aria-disabled="true"])',
      )
      ?.focus();
  }, [currentStep?.id]);

  const root = cn(
    paper,
    "flex w-full max-w-sm flex-col rounded-2xl p-2",
    className,
  );

  const completedChoice = choice ?? confirmedAnswers;

  if (completedChoice !== undefined) {
    return (
      <div
        {...props}
        {...focusHandlers}
        ref={setReceiptRef}
        tabIndex={-1}
        data-slot="question-flow"
        data-state="receipt"
        className={cn(root, "gap-3")}
      >
        {steps.flatMap((step) => {
          const selected = answerFor(completedChoice, step.id);
          if (!selected?.length) return [];
          const labels = step.options
            .filter((option) => selected.includes(option.id))
            .map((option) => option.label)
            .join(", ");
          return (
            <div key={step.id} className="flex flex-col gap-0.5 px-2 py-1">
              <span className="text-muted-foreground text-xs leading-4">
                {step.question}
              </span>
              <span className="text-foreground/80 text-[13.5px] leading-5 break-words">
                {labels}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (!onComplete) {
    return (
      <div
        {...props}
        {...focusHandlers}
        data-slot="question-flow"
        data-state="open"
        className={cn(root, "gap-5")}
      >
        {steps.map((step) => {
          const questionId = `${questionPrefix}-${step.id}`;
          return (
            <div key={step.id} className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5 px-2 pt-1">
                <p
                  id={questionId}
                  className="text-[13.5px] leading-5 font-medium"
                >
                  {step.question}
                </p>
                {step.description ? (
                  <p className="text-muted-foreground text-xs leading-4">
                    {step.description}
                  </p>
                ) : null}
              </div>
              <OptionList
                aria-labelledby={questionId}
                options={step.options}
                className="max-w-none border-0 bg-transparent p-0 dark:bg-transparent"
              />
            </div>
          );
        })}
      </div>
    );
  }

  if (!currentStep) {
    return (
      <div
        {...props}
        {...focusHandlers}
        data-slot="question-flow"
        data-state="open"
        className={root}
      />
    );
  }

  const questionId = `${questionPrefix}-${currentStep.id}`;
  const currentAnswer =
    answerFor(drafts, currentStep.id) ?? answerFor(answers, currentStep.id);
  const finalStep = currentIndex === steps.length - 1;

  const confirm = (ids: string[]) => {
    const nextAnswers = { ...answers, [currentStep.id]: ids };
    if (!finalStep) {
      setAnswers(nextAnswers);
      setStepIndex(currentIndex + 1);
      return;
    }
    const stepIds = new Set(steps.map((step) => step.id));
    const completedAnswers = Object.fromEntries(
      Object.entries(nextAnswers).filter(([id]) => stepIds.has(id)),
    );
    setIsCompleting(true);
    try {
      return Promise.resolve(onComplete(completedAnswers)).then(
        () => {
          setAnswers(nextAnswers);
          setConfirmedAnswers(completedAnswers);
        },
        (error) => {
          setIsCompleting(false);
          throw error;
        },
      );
    } catch (error) {
      setIsCompleting(false);
      return Promise.reject(error);
    }
  };

  return (
    <div
      {...props}
      {...focusHandlers}
      data-slot="question-flow"
      data-state="open"
      className={cn(root, "gap-3")}
    >
      <div className="flex items-center justify-between gap-3 px-2 pt-1">
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {currentIndex + 1} of {steps.length}
        </span>
        {currentIndex > 0 ? (
          <button
            type="button"
            disabled={isCompleting}
            onClick={() => setStepIndex(currentIndex - 1)}
            className={cn(
              ghostButton,
              "h-7 px-2.5 text-xs font-medium",
              isCompleting && "cursor-default opacity-40",
            )}
          >
            Back
          </button>
        ) : null}
      </div>
      <div
        role="progressbar"
        aria-valuenow={currentIndex + 1}
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuetext={`Question ${currentIndex + 1} of ${steps.length}`}
        className="bg-foreground/[0.08] inset-ring-border mx-2 h-[3px] overflow-hidden rounded-full inset-ring forced-colors:outline"
      >
        <div
          style={{ width: `${((currentIndex + 1) / steps.length) * 100}%` }}
          className="bg-foreground/80 h-full transition-[width] duration-200 forced-color-adjust-none motion-reduce:transition-none"
        />
      </div>
      <div className="flex flex-col gap-0.5 px-2">
        <p id={questionId} className="text-[13.5px] leading-5 font-medium">
          {currentStep.question}
        </p>
        {currentStep.description ? (
          <p className="text-muted-foreground text-xs leading-4">
            {currentStep.description}
          </p>
        ) : null}
      </div>
      <div ref={optionListRef}>
        <OptionList
          key={currentStep.id}
          aria-labelledby={questionId}
          options={currentStep.options}
          selectionMode={currentStep.selectionMode}
          defaultValue={currentAnswer}
          minSelections={currentStep.minSelections}
          maxSelections={currentStep.maxSelections}
          onConfirm={confirm}
          onSelectionChange={(ids) =>
            setDrafts((current) => ({ ...current, [currentStep.id]: ids }))
          }
          confirmLabel={finalStep ? completeLabel : "Next"}
          className="max-w-none border-0 bg-transparent p-0 dark:bg-transparent"
        />
      </div>
    </div>
  );
}
