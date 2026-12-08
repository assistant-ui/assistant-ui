"use client";

import { useEffect, useState } from "react";
import {
  CodeRunner,
  type RunState,
} from "@/components/assistant-ui/elements/code-runner";

const noop = () => {};

const CODE = `const queue = createMessageQueue(driver);
queue.enqueue("also add a changeset");
console.log(queue.size);`;

const OUTPUT = ["1", "→ drains when the run settles"];

export function CodeRunnerLive() {
  const [state, setState] = useState<RunState>("ok");

  useEffect(() => {
    if (state !== "running") return;
    const id = setTimeout(() => setState("ok"), 1400);
    return () => clearTimeout(id);
  }, [state]);

  return (
    <CodeRunner
      language="typescript"
      code={CODE}
      state={state}
      output={state === "running" ? [] : OUTPUT}
      {...(state === "ok" ? { durationMs: 38 } : {})}
      onRun={() => setState("running")}
    />
  );
}

export function CodeRunnerNotRun() {
  return (
    <CodeRunner
      language="typescript"
      code={CODE}
      state="idle"
      output={[]}
      onRun={noop}
    />
  );
}

export function CodeRunnerRunning() {
  return (
    <CodeRunner
      language="typescript"
      code={CODE}
      state="running"
      output={[]}
      onRun={noop}
    />
  );
}

export function CodeRunnerFailed() {
  return (
    <CodeRunner
      language="typescript"
      code={`const queue = createMessageQueue();
queue.enqueue("also add a changeset");`}
      state="error"
      output={[
        "TypeError: Cannot read properties of undefined (reading 'subscribe')",
        "    at createMessageQueue (queue.ts:4:10)",
      ]}
      durationMs={12}
      onRun={noop}
    />
  );
}

export function CodeRunnerNoOutput() {
  return (
    <CodeRunner
      language="python"
      code={`import json
config = json.loads('{"model": "claude-sonnet-4-5"}')`}
      state="ok"
      output={[]}
      durationMs={21}
      onRun={noop}
    />
  );
}

export function CodeRunnerReadOnly() {
  return (
    <CodeRunner
      language="typescript"
      code={CODE}
      state="ok"
      output={OUTPUT}
      durationMs={38}
    />
  );
}

export function CodeRunnerLongOutput() {
  return (
    <CodeRunner
      language="python"
      code={`import pandas as pd
df = pd.read_csv("s3://acme-analytics/exports/2026-11/events.csv", usecols=["thread_id", "model", "input_tokens", "output_tokens"])
print(df.groupby("model")[["input_tokens", "output_tokens"]].sum().sort_values("input_tokens", ascending=False))`}
      state="ok"
      output={[
        "                     input_tokens  output_tokens",
        "model",
        "claude-sonnet-4-5        18402211        2210934",
        "claude-haiku-4-5          9120448         804112",
        "gpt-4o-mini               4410093         391207",
        "claude-opus-4-1           1203377         188450",
        "gemini-2.5-flash           880216          70114",
      ]}
      durationMs={2840}
      onRun={noop}
    />
  );
}
