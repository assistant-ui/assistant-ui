"use client";

import { useEffect, useState } from "react";
import {
  DotMatrix,
  dotMatrixStates,
  type DotMatrixState,
} from "@/registry/ui/base/dot-matrix";
import { Button } from "@/registry/ui/base/button";

export function DotMatrixDemo() {
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-8 p-10 sm:grid-cols-5">
      {dotMatrixStates.map((state) => (
        <div key={state} className="flex flex-col items-center gap-3">
          <DotMatrix state={state} className="size-8" />
          <span className="text-muted-foreground font-mono text-xs">
            {state}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DotMatrixLifecycleDemo() {
  const lifecycle = [
    "idle",
    "connecting",
    "loading",
    "thinking",
    "streaming",
    "success",
  ] as const satisfies readonly DotMatrixState[];
  const [step, setStep] = useState(0);
  const state = lifecycle[step % lifecycle.length]!;

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-10">
      <div className="flex items-center gap-3">
        <DotMatrix state={state} className="size-10" />
        <span className="text-muted-foreground font-mono text-[13px]">
          {state}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={() => setStep((s) => s + 1)}>
          Next state
        </Button>
        <Button
          variant="outline"
          onClick={() => setStep(0)}
          disabled={state === "idle"}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}

export function DotMatrixInlineDemo() {
  const [running, setRunning] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => setRunning((r) => !r), 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-10">
      <div className="flex items-center gap-2 text-[13px]">
        <DotMatrix state={running ? "loading" : "success"} />
        {running ? "Generating response…" : "Done"}
      </div>
      <div className="bg-foreground text-background flex items-center gap-2 rounded-lg px-4 py-3 text-[13px]">
        <DotMatrix state={running ? "thinking" : "success"} />
        {running ? "Thinking…" : "Done"}
      </div>
      <div className="flex items-center gap-2 text-[13px]">
        <DotMatrix state={running ? "recording" : "stopped"} />
        {running ? "Recording…" : "Stopped"}
      </div>
    </div>
  );
}

export function DotMatrixSizesDemo() {
  return (
    <div className="flex items-end justify-center gap-8 p-10">
      {(["size-4", "size-6", "size-10", "size-16"] as const).map((size) => (
        <div key={size} className="flex flex-col items-center gap-3">
          <DotMatrix state="loading" className={size} />
          <span className="text-muted-foreground font-mono text-xs">
            {size}
          </span>
        </div>
      ))}
    </div>
  );
}
