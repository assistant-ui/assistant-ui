"use client";

import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import Image from "next/image";
import { useState } from "react";
import { CodeRunner } from "@/components/assistant-ui/elements/code-runner";
import {
  ComputerUse,
  type ComputerStep,
} from "@/components/assistant-ui/elements/computer-use";
import {
  RunActivity,
  type RunActivityEntry,
} from "@/components/assistant-ui/elements/run-activity";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { IMAGES } from "../../../lib/images";
import { errorText, FailedTool, useReveal } from "./shared";

function seconds(ms: number) {
  return ms < 60_000
    ? `${Math.round(ms / 1000)}s`
    : `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export const UseComputer: ToolCallMessagePartComponent<
  { task?: string; url?: string },
  { steps?: ComputerStep[]; durationMs?: number; outcome?: string }
> = ({ args, result, isError }) => {
  const [open, setOpen] = useState(false);
  const steps = result?.steps ?? [];
  const shown = useReveal(steps.length, result !== undefined && !isError, 700);
  const replaying = result !== undefined && shown < steps.length;
  const entries: RunActivityEntry[] = steps.slice(0, shown).map((step) => {
    const label = `${step.action === "type" ? "Typed" : "Clicked"} ${step.target}`;
    return {
      id: step.id,
      kind: "tool",
      label,
      content: <span className="text-muted-foreground">{label}</span>,
    };
  });
  if (isError) {
    return (
      <RunActivity
        status="error"
        statusLabel="Stopped"
        entries={[]}
        open={false}
        onOpenChange={setOpen}
        attention={
          <FailedTool
            name="use_computer"
            target={args.url ?? ""}
            result={result}
          />
        }
      />
    );
  }
  const working = result === undefined || replaying;
  return (
    <RunActivity
      status={working ? "running" : "complete"}
      statusLabel={
        working
          ? (args.task ?? "Working in the browser")
          : (result.outcome ?? "Done")
      }
      {...(!working && result.durationMs !== undefined
        ? { durationLabel: `· ${seconds(result.durationMs)}` }
        : {})}
      entries={entries}
      open={open}
      onOpenChange={setOpen}
      className="w-full max-w-md"
    >
      <ComputerUse
        url={args.url ?? ""}
        steps={steps.slice(0, shown)}
        activeIndex={shown - 1}
      >
        <Image
          src={IMAGES.bookingPage}
          alt="The restaurant's booking page"
          width={640}
          height={300}
          unoptimized
          className="block h-auto w-full"
        />
      </ComputerUse>
    </RunActivity>
  );
};

export const RunCode: ToolCallMessagePartComponent<
  { language?: string; code?: string },
  { stdout?: string[]; durationMs?: number }
> = ({ args, result, isError }) => {
  const output = isError
    ? errorText(result).split("\n")
    : (result?.stdout ?? []);
  return (
    <CodeRunner
      language={args.language ?? ""}
      code={args.code ?? ""}
      state={result === undefined ? "running" : isError ? "error" : "ok"}
      output={output}
      {...(result?.durationMs !== undefined
        ? { durationMs: result.durationMs }
        : {})}
    />
  );
};

export const FetchUrl: ToolCallMessagePartComponent<
  { url?: string },
  unknown
> = ({ args, result, isError, status }) => {
  const [open, setOpen] = useState(false);
  const url = args.url ?? "";
  if (isError) {
    return (
      <FailedTool
        name="fetch_url"
        target={url}
        result={result}
        retryText={`Try fetching ${url} again`}
        skipText="Skip it and carry on without that page"
      />
    );
  }
  return (
    <ToolCall
      label="Fetched"
      activeLabel="Fetching"
      query={url}
      request={`GET ${url}`}
      result={result === undefined ? "" : JSON.stringify(result, null, 1)}
      running={status.type === "running" || result === undefined}
      open={open}
      onOpenChange={setOpen}
    />
  );
};
