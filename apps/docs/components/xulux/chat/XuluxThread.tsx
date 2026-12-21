"use client";

import { Button } from "@/components/ui/button";
import { AssistantComposer } from "@/components/pages/docs/assistant/composer";
import { AssistantActionBar } from "@/components/pages/docs/assistant/assistant-action-bar";
import { AssistantFooter } from "@/components/pages/docs/assistant/footer";
import { UserMessage } from "@/components/pages/docs/assistant/messages";
import { useAssistantPanel } from "@/components/pages/docs/assistant/context";
import { Reasoning } from "@/components/assistant-ui/elements/reasoning.aui";
import { DotMatrix } from "@/components/ui/dot-matrix";
import { analytics } from "@/lib/analytics";
import { getComposerMessageMetrics } from "@/lib/assistant-analytics-helpers";
import { lazyComponent } from "@/lib/lazy-component";
import { getContextWindow } from "@/lib/model";
import {
  useXuluxAnalytics,
  withXuluxContext,
} from "@/lib/xulux/analytics-context";
import { getXuluxThreadWelcome } from "@/lib/xulux/thread-welcome";
import { XULUX_MODEL_ID } from "@/lib/xulux/usage-budget-codes";
import {
  AuiIf,
  ErrorPrimitive,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { BookOpen } from "lucide-react";
import { type ReactNode, Suspense, useEffect, useMemo, useRef } from "react";
import { XuluxPoweredBy } from "../XuluxPoweredBy";
import { useXuluxTemplateContext } from "./XuluxTemplateContext";
import { LearnCourseResultFooter, XuluxToolCall } from "./XuluxToolCall";
import { XuluxUsageLimitBanner } from "./XuluxUsageLimitBanner";

const XULUX_MODEL_CONTEXT = { config: { modelName: XULUX_MODEL_ID } };

export function XuluxThread({
  onNewThread,
  learn,
}: {
  onNewThread?: () => void;
  learn?: {
    started: boolean;
    onStartCourse: () => void;
    startDisabled?: boolean;
  };
}): ReactNode {
  const template = useXuluxTemplateContext();
  const welcome = useMemo(() => getXuluxThreadWelcome(template), [template]);

  return (
    <ThreadPrimitive.Root className="bg-background flex h-full flex-col">
      <XuluxPendingMessageHandler />
      <ThreadPrimitive.Viewport className="flex flex-1 scrollbar-none flex-col overflow-y-auto overscroll-contain px-3 pt-3">
        <AuiIf condition={(s) => s.thread.isEmpty}>
          {learn ? (
            <XuluxLearnWelcome
              started={learn.started}
              onStartCourse={learn.onStartCourse}
              {...(learn.startDisabled !== undefined
                ? { startDisabled: learn.startDisabled }
                : {})}
            />
          ) : (
            <XuluxWelcome welcome={welcome} templateTitle={template?.title} />
          )}
        </AuiIf>

        <div className="px-1.5" data-slot="thread-messages">
          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.role === "user") return <UserMessage />;
              if (message.role === "assistant")
                return <XuluxAssistantMessage />;
              return null;
            }}
          </ThreadPrimitive.Messages>
        </div>

        <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto flex flex-col overflow-visible rounded-t-xl">
          <XuluxComposer
            {...(onNewThread ? { onNewThread } : {})}
            placeholder={
              learn
                ? "Ask a question about the course..."
                : welcome.composerPlaceholder
            }
          />
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
      <AssistantFooter
        {...(onNewThread ? { onNewThread } : {})}
        showNewThread={!learn}
        contextWindow={getContextWindow(XULUX_MODEL_ID)}
        centerContent={<XuluxPoweredBy className="min-w-0 truncate px-1" />}
      />
    </ThreadPrimitive.Root>
  );
}

function XuluxPendingMessageHandler(): ReactNode {
  const { pendingMessage, clearPendingMessage } = useAssistantPanel();
  const aui = useAui();
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const processedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingMessage || processedRef.current === pendingMessage) return;
    if (isRunning) return;

    processedRef.current = pendingMessage;
    clearPendingMessage();
    aui.thread.append(pendingMessage);
  }, [pendingMessage, clearPendingMessage, aui, isRunning]);

  return null;
}

function XuluxComposer({
  onNewThread,
  placeholder,
}: {
  onNewThread?: () => void;
  placeholder: string;
}): ReactNode {
  const aui = useAui();
  const analyticsCtx = useXuluxAnalytics();

  useEffect(
    () =>
      aui.modelContext.register({
        getModelContext: () => XULUX_MODEL_CONTEXT,
      }),
    [aui],
  );

  return (
    <div>
      <XuluxUsageLimitBanner {...(onNewThread ? { onNewThread } : {})} />
      <AssistantComposer
        placeholder={placeholder}
        onSubmit={() => {
          const metrics = getComposerMessageMetrics(aui.composer.getState());
          if (!metrics) return;
          analytics.xulux.promptSubmitted(
            withXuluxContext(analyticsCtx, {
              source: "composer",
              message_length: metrics.messageLength,
            }),
          );
        }}
      />
    </div>
  );
}

function XuluxLearnWelcome({
  started,
  onStartCourse,
  startDisabled,
}: {
  started: boolean;
  onStartCourse: () => void;
  startDisabled?: boolean;
}): ReactNode {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
      <span className="text-primary bg-background mb-3 flex size-9 items-center justify-center rounded-lg border">
        <BookOpen className="size-4" />
      </span>
      <h2 className="text-base font-semibold tracking-tight">
        {started ? "Your course is ready" : "Learn by building"}
      </h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        {started
          ? "Continue in this thread and your course progress will stay connected."
          : "Follow a guided assistant-ui course while keeping the normal chat available for questions."}
      </p>
      {!started ? (
        <Button
          type="button"
          className="mt-5"
          onClick={onStartCourse}
          disabled={startDisabled}
        >
          Start course
        </Button>
      ) : null}
    </div>
  );
}

function PlainText() {
  return (
    <MessagePartPrimitive.Text
      smooth={false}
      className="break-words whitespace-pre-wrap"
    />
  );
}

const XuluxMarkdownText = lazyComponent(
  () => import("./XuluxMarkdownText").then((mod) => mod.XuluxMarkdownText),
  PlainText,
);

function XuluxAssistantMessage(): ReactNode {
  return (
    <MessagePrimitive.Root className="py-2" data-role="assistant">
      <div className="text-sm [&_[data-part-type=tool-call]+[data-part-type=text]]:mt-2.5">
        <MessagePrimitive.Parts>
          {({ part }) => {
            if (part.type === "text") {
              return (
                <div data-part-type="text">
                  <Suspense fallback={<PlainText />}>
                    <XuluxMarkdownText />
                  </Suspense>
                </div>
              );
            }
            if (part.type === "reasoning") {
              return (
                <div data-part-type="reasoning">
                  <Reasoning {...part} />
                </div>
              );
            }
            if (part.type === "tool-call") {
              return (
                <div data-part-type="tool-call">
                  {part.toolUI ?? <XuluxToolCall {...part} />}
                </div>
              );
            }
            return null;
          }}
        </MessagePrimitive.Parts>
        <LearnCourseResultFooter />

        <AuiIf
          condition={(s) =>
            s.thread.isRunning && s.message.content.length === 0
          }
        >
          <div className="text-muted-foreground flex items-center gap-2 py-1">
            <DotMatrix state="connecting" aria-hidden />
            <span className="text-sm">Connecting</span>
          </div>
        </AuiIf>
        <MessagePrimitive.Error>
          <ErrorPrimitive.Root className="border-destructive bg-destructive/10 text-destructive dark:bg-destructive/5 mt-2 rounded-md border p-2 text-xs dark:text-red-200">
            <ErrorPrimitive.Message className="line-clamp-2" />
          </ErrorPrimitive.Root>
        </MessagePrimitive.Error>
      </div>
      <AssistantActionBar />
    </MessagePrimitive.Root>
  );
}

function XuluxWelcome({
  welcome,
  templateTitle,
}: {
  welcome: ReturnType<typeof getXuluxThreadWelcome>;
  templateTitle?: string | undefined;
}): ReactNode {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
      {templateTitle ? (
        <span className="text-muted-foreground mb-3 inline-block rounded-full border px-2.5 py-0.5 text-xs">
          {templateTitle}
        </span>
      ) : null}
      <h2 className="text-base font-semibold tracking-tight">
        {welcome.headline}
      </h2>
      <p className="text-muted-foreground mt-1 max-w-sm text-sm">
        {welcome.body}
      </p>
    </div>
  );
}
