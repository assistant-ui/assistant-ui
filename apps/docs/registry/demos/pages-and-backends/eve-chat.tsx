"use client";

import { useId, useMemo, useState } from "react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Tools,
  useExternalStoreRuntime,
  type RespondToToolApprovalOptions,
  type ThreadMessageLike,
  type ToolCallMessagePartProps,
} from "@assistant-ui/react";
import { eveAskQuestionToolkit } from "../../../../registry/templates/eve/components/eve-ask-question";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { field, paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

type Approval = NonNullable<ToolCallMessagePartProps["approval"]>;

const PROMPT = "Which region should the preview deploy to?";

const QUESTION: Approval = {
  id: "deploy-region",
  display: "questions",
  questions: [
    {
      id: "region",
      prompt: PROMPT,
      options: [
        { id: "iad1", label: "Washington, D.C.", description: "us-east" },
        { id: "fra1", label: "Frankfurt", description: "eu-central" },
        { id: "hnd1", label: "Tokyo", description: "ap-northeast" },
      ],
    },
  ],
};

const USER: ThreadMessageLike = {
  id: "user-1",
  role: "user",
  content: "Deploy a preview of this branch.",
};

const STEPS = [
  {
    title: "Mount the runtime",
    code: "const runtime = useEveAgentRuntime();",
    text: "Wraps Eve's useEveAgent hook from eve/react as an assistant-ui external store runtime. Eve owns the session and the thread renders it.",
  },
  {
    title: "Send a turn",
    code: "export default withEve(withAui(nextConfig));",
    text: "The composer message goes to the Eve channel that withEve() mounts in next.config.ts. A per-turn runConfig.custom bag reaches Eve as clientContext.",
  },
  {
    title: "Stream the session",
    code: "convertEveMessages(…)",
    text: "Eve streams the session and the runtime converts its message parts into thread messages: text, reasoning, dynamic tool calls, and approval requests.",
  },
  {
    title: "Answer a question",
    code: "Tools({ toolkit: eveAskQuestionToolkit })",
    text: "Eve's ask_question tool pauses the turn. The runtime turns it into a tool approval, the toolkit draws it, and the answer returns through respondToApproval.",
  },
] as const;

const messagesFor = (
  step: number,
  approval: Approval,
): readonly ThreadMessageLike[] => {
  if (step === 0) return [];
  if (step === 1) return [USER];
  const answered = approval.answers !== undefined;
  return [
    USER,
    {
      id: "assistant-1",
      role: "assistant",
      content: [
        {
          type: "reasoning",
          text: "The branch builds. The deploy target is the one open choice.",
        },
        {
          type: "text",
          text: "The branch builds cleanly. One choice before the preview deploys.",
        },
        ...(step === 3
          ? [
              {
                type: "tool-call" as const,
                toolCallId: "call-ask-1",
                toolName: "ask_question",
                args: { question: PROMPT },
                approval,
              },
            ]
          : []),
      ],
      status:
        step === 3 && !answered
          ? { type: "requires-action", reason: "tool-calls" }
          : { type: "complete", reason: "stop" },
    },
  ];
};

function Snapshot({ step }: { step: number }) {
  const [approval, setApproval] = useState<Approval>(QUESTION);
  const messages = useMemo(() => messagesFor(step, approval), [step, approval]);

  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages,
    convertMessage: (message) => message,
    isRunning: step === 1,
    isSendDisabled: true,
    onNew: async () => {},
    onRespondToToolApproval: ({
      answers,
      approved,
    }: RespondToToolApprovalOptions) => {
      if (answers) setApproval({ ...QUESTION, approved, answers });
    },
  });
  const config = AuiConfig({
    tools: Tools({ toolkit: eveAskQuestionToolkit }),
  });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <Thread autoFocus={false} />
    </AssistantRuntimeProvider>
  );
}

export function EveChatDemo() {
  const [step, setStep] = useState(0);
  const stepsId = useId();
  const current = STEPS[step] ?? STEPS[0];

  return (
    <figure
      className={cn(
        paper,
        "rounded-document flex h-[32rem] w-full max-w-2xl flex-col overflow-hidden",
      )}
    >
      <figcaption className="border-foreground/10 text-muted-foreground flex flex-col gap-1 border-b px-4 py-2.5 text-xs">
        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="text-foreground font-mono">app/page.tsx</span>
          <span className="text-foreground">
            Walkthrough, not connected to Eve
          </span>
        </span>
        <span>
          The page runs on <span className="font-mono">@assistant-ui/eve</span>{" "}
          and an Eve agent, which this site does not install. The thread here is
          drawn from fixed messages.
        </span>
      </figcaption>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div
          className={cn(
            field,
            "flex min-h-0 shrink-0 flex-col overflow-y-auto sm:w-64",
          )}
        >
          <h3 id={stepsId} className="sr-only">
            Steps
          </h3>
          <ol
            aria-labelledby={stepsId}
            className="flex gap-1 overflow-x-auto p-2 sm:flex-col sm:overflow-x-visible"
          >
            {STEPS.map((item, index) => (
              <li key={item.title} className="shrink-0">
                <button
                  type="button"
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => setStep(index)}
                  className={cn(
                    "focus-visible:ring-ring/50 flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-start text-sm outline-none focus-visible:ring-1",
                    index === step
                      ? "bg-foreground/[0.06] text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.025]",
                  )}
                >
                  <span className="text-xs tabular-nums">{index + 1}</span>
                  <span className="whitespace-nowrap">{item.title}</span>
                </button>
              </li>
            ))}
          </ol>
          <div aria-live="polite" className="px-4 pt-1 pb-4">
            <pre className="text-foreground overflow-x-auto py-1 font-mono text-[11px] leading-5">
              <code>{current.code}</code>
            </pre>
            <p className="text-muted-foreground mt-1 text-xs leading-5">
              {current.text}
            </p>
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <Snapshot step={step} />
        </div>
      </div>
    </figure>
  );
}
