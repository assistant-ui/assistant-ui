"use client";

import { useState } from "react";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { CodeBlock } from "@/components/ui/code-block";
import {
  WiredThread,
  useTicks,
} from "@/components/pages/library/demos/wired/wired-thread";

/** One thing to ask an agent that has the skill, and what the skill has it do. */
export type SkillPrompt = {
  prompt: string;
  /** The file of the skill the agent reads for this: `SKILL.md` or one of its references. */
  reads: string;
  /** What the file has the agent run or write, in order. */
  steps: readonly {
    /** The file written, or `Terminal` for a command. */
    title: string;
    language: string;
    code: string;
  }[];
  reply: string;
};

const READ_TENTHS = 12;
const STEP_TENTHS = 6;

/** A thread with an agent that has one skill: pick a prompt, watch it read the skill, then do what the skill says. */
export function SkillDemo({
  skill,
  description,
  prompts,
}: {
  skill: string;
  /** What the skill is for, which answers a prompt the script does not have. */
  description: string;
  prompts: readonly SkillPrompt[];
}) {
  const [run, setRun] = useState<{
    id: number;
    script: SkillPrompt;
    open: boolean;
    stopped: boolean;
  } | null>(null);
  const total = READ_TENTHS + (run?.script.steps.length ?? 0) * STEP_TENTHS;
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, total);
  const running = run !== null && !run.stopped && tick < total;
  const reading = running && tick < READ_TENTHS;
  const shown = run
    ? Math.min(
        run.script.steps.length,
        Math.max(0, Math.floor((tick - READ_TENTHS) / STEP_TENTHS) + 1),
      )
    : 0;

  return (
    <WiredThread
      starters={prompts.map((entry) => entry.prompt)}
      placeholder={`Ask what the ${skill} skill covers`}
      hint={`Pick something to ask an agent that has the ${skill} skill.`}
      prompt={run?.script.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          script: prompts.find((entry) => entry.prompt === prompt) ?? {
            prompt,
            reads: "SKILL.md",
            steps: [],
            reply: description,
          },
          open: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <ToolCall
            label={run.stopped && tick < READ_TENTHS ? "Stopped" : "Read skill"}
            activeLabel="Reading skill"
            query={`${skill}/${run.script.reads}`}
            request={JSON.stringify({ skill, file: run.script.reads })}
            result={
              run.stopped && tick < READ_TENTHS
                ? "No result, the read was stopped."
                : `Loaded ${skill}/${run.script.reads}`
            }
            running={reading}
            failed={run.stopped && tick < READ_TENTHS}
            open={run.open}
            onOpenChange={(open) =>
              setRun((current) => current && { ...current, open })
            }
          />
          {!reading &&
            tick >= READ_TENTHS &&
            run.script.steps.slice(0, shown).map((step) => (
              <CodeBlock
                key={step.title + step.code}
                title={step.title}
                className="fade-in animate-in my-0 w-full duration-500"
              >
                <DeferredHighlight
                  language={step.language}
                  theme={{ light: "github-light", dark: "github-dark" }}
                  addDefaultStyles={false}
                  showLanguage={false}
                >
                  {step.code}
                </DeferredHighlight>
              </CodeBlock>
            ))}
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped ? "Stopped before it finished." : run.script.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
