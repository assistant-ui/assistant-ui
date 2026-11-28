"use client";

import { useEffect, useState } from "react";
import { PlayIcon } from "lucide-react";
import type { ToolCallMessagePartStatus } from "@assistant-ui/react";
import {
  ToolFallbackRoot,
  ToolFallbackTrigger,
  ToolFallbackContent,
  ToolFallbackArgs,
  ToolFallbackApproval,
  ToolFallbackResult,
} from "@/registry/assistant-ui/elements/tool-fallback.aui";
import { SampleFrame } from "@/registry/assistant-ui/examples/lib/sample-frame";
import { Button } from "@/registry/assistant-ui/ui/button";
import { RuntimeDemo } from "@/registry/assistant-ui/examples/lib/surface";

export function ToolFallbackSample() {
  return (
    <SampleFrame className="flex h-auto items-center p-6">
      <ToolFallbackRoot>
        <ToolFallbackTrigger
          toolName="get_weather"
          status={{ type: "complete" }}
        />
        <ToolFallbackContent>
          <ToolFallbackArgs
            argsText={JSON.stringify({ location: "San Francisco" }, null, 2)}
          />
          <ToolFallbackResult
            result={{ temperature: 72, condition: "Sunny", humidity: 45 }}
          />
        </ToolFallbackContent>
      </ToolFallbackRoot>
    </SampleFrame>
  );
}

export function ToolFallbackReceiptSample() {
  return (
    <SampleFrame className="flex h-auto items-center p-6">
      <ToolFallbackRoot defaultOpen>
        <ToolFallbackTrigger
          toolName="send_email"
          status={{ type: "complete" }}
        />
        <ToolFallbackContent>
          <ToolFallbackArgs
            argsText={JSON.stringify(
              { to: "team@example.com", subject: "Weekly summary" },
              null,
              2,
            )}
          />
          <ToolFallbackApproval
            approval={{
              id: "send-weekly-summary",
              prompt: "Send the weekly summary to team@example.com?",
              approved: true,
            }}
          />
          <ToolFallbackResult result={{ sent: true }} />
        </ToolFallbackContent>
      </ToolFallbackRoot>
    </SampleFrame>
  );
}

export function ToolFallbackCompletedSample() {
  return (
    <SampleFrame className="flex h-auto items-center p-6">
      <ToolFallbackRoot defaultOpen>
        <ToolFallbackTrigger
          toolName="get_weather"
          status={{ type: "complete" }}
        />
        <ToolFallbackContent>
          <ToolFallbackArgs
            argsText={JSON.stringify({ location: "San Francisco" }, null, 2)}
          />
          <ToolFallbackResult
            result={{ temperature: 72, condition: "Sunny", humidity: 45 }}
          />
        </ToolFallbackContent>
      </ToolFallbackRoot>
    </SampleFrame>
  );
}
export function ToolFallbackCancelledSample() {
  return (
    <SampleFrame className="flex h-auto items-center p-6">
      <ToolFallbackRoot className="border-muted-foreground/30 bg-muted/30">
        <ToolFallbackTrigger
          toolName="long_running_task"
          status={{ type: "incomplete", reason: "cancelled" }}
        />
        <ToolFallbackContent>
          <ToolFallbackArgs
            argsText={JSON.stringify({ task: "process_data" }, null, 2)}
            className="opacity-60"
          />
        </ToolFallbackContent>
      </ToolFallbackRoot>
    </SampleFrame>
  );
}

function ToolFallbackStreamingDemo() {
  const [status, setStatus] = useState<ToolCallMessagePartStatus>({
    type: "complete",
  });
  const [isOpen, setIsOpen] = useState(false);
  const [streamedArgs, setStreamedArgs] = useState("");
  const [result, setResult] = useState<object | undefined>(undefined);

  const fullArgs = JSON.stringify({ location: "San Francisco" }, null, 2);

  const isRunning = status.type === "running";

  const [syncedRunning, setSyncedRunning] = useState<boolean | null>(null);

  if (syncedRunning !== isRunning) {
    setSyncedRunning(isRunning);
    if (isRunning) {
      setIsOpen(true);
      setStreamedArgs("");
      setResult(undefined);
    }
  }

  useEffect(() => {
    if (!isRunning) return;

    let index = 0;
    const argsInterval = setInterval(() => {
      if (index < fullArgs.length) {
        setStreamedArgs(fullArgs.slice(0, index + 1));
        index++;
      } else {
        clearInterval(argsInterval);
        // Simulate tool execution delay
        setTimeout(() => {
          const fullResult = {
            temperature: 72,
            condition: "Sunny",
            humidity: 45,
          };
          setResult(fullResult);
          setStatus({ type: "complete" });
        }, 500);
      }
    }, 30);

    return () => clearInterval(argsInterval);
  }, [isRunning, fullArgs]);

  const handleStart = () => {
    setStreamedArgs("");
    setResult(undefined);
    setStatus({ type: "running" });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={handleStart}
          disabled={isRunning}
          className="gap-1.5"
        >
          <PlayIcon className="size-3" />
          {isRunning ? "Running..." : "Start Tool Call"}
        </Button>
      </div>
      <ToolFallbackRoot open={isOpen} onOpenChange={setIsOpen}>
        <ToolFallbackTrigger toolName="get_weather" status={status} />
        <ToolFallbackContent>
          {streamedArgs ? (
            <ToolFallbackArgs argsText={streamedArgs} />
          ) : (
            <div className="text-muted-foreground/50 px-4 italic">
              Click &quot;Start Tool Call&quot; to see the streaming effect
            </div>
          )}
          {result && <ToolFallbackResult result={result} />}
        </ToolFallbackContent>
      </ToolFallbackRoot>
    </div>
  );
}

export function ToolFallbackStreamingSample() {
  return (
    <SampleFrame className="h-auto p-4">
      <ToolFallbackStreamingDemo />
    </SampleFrame>
  );
}

export function AuiToolFallbackDemo() {
  return (
    <RuntimeDemo>
      <ToolFallbackSample />
    </RuntimeDemo>
  );
}

export function AuiToolFallbackReceiptDemo() {
  return (
    <RuntimeDemo>
      <ToolFallbackReceiptSample />
    </RuntimeDemo>
  );
}
