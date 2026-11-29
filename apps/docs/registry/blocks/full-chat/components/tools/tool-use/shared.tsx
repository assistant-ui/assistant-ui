"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { useEffect, useState } from "react";
import { GenerationLoader } from "@/components/assistant-ui/elements/loading-state";
import { ToolError } from "@/components/assistant-ui/elements/tool-error";

export type Status = { type: string };

export function isRunning(status: Status) {
  return status.type === "running";
}

export function errorText(result: unknown) {
  if (typeof result === "string") return result;
  if (result && typeof result === "object" && "error" in result) {
    const { error } = result as { error: unknown };
    if (typeof error === "string") return error;
  }
  return "The tool did not finish.";
}

export function Loader({ label }: { label: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 120);
    return () => clearInterval(timer);
  }, []);
  return (
    <GenerationLoader
      label={label}
      tick={tick}
      className="w-full max-w-sm items-start py-2"
    />
  );
}

/** Steps through `count` items one at a time, once `active` turns on. */
export function useReveal(count: number, active: boolean, everyMs: number) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!active || shown >= count) return;
    const timer = setTimeout(() => setShown((value) => value + 1), everyMs);
    return () => clearTimeout(timer);
  }, [active, count, everyMs, shown]);
  return shown;
}

/** True while this message is the newest one and no reply is running, so its controls still mean something. */
export function useIsLive() {
  return useAuiState(
    (s) => !s.thread.isRunning && s.thread.messages.at(-1)?.id === s.message.id,
  );
}

export function useSend() {
  const aui = useAui();
  return (text: string) => aui.thread().append(text);
}

export function FailedTool({
  name,
  target,
  result,
  retryText,
  skipText,
}: {
  name: string;
  target: string;
  result: unknown;
  /** Sent as the person's message when they press Retry; without it the card only reports the failure. */
  retryText?: string;
  skipText?: string;
}) {
  const live = useIsLive();
  const running = useAuiState((s) => s.thread.isRunning);
  const send = useSend();
  const [retried, setRetried] = useState(false);
  const retryable = live && !retried && retryText !== undefined;
  return (
    <ToolError
      name={name}
      target={target}
      message={errorText(result)}
      attempt={1}
      maxAttempts={retryable || (retried && running) ? 3 : 1}
      retrying={retried && running}
      {...(retryable
        ? {
            onRetry: () => {
              setRetried(true);
              send(retryText);
            },
            ...(skipText
              ? {
                  onSkip: () => {
                    setRetried(true);
                    send(skipText);
                  },
                }
              : {}),
          }
        : {})}
    />
  );
}
