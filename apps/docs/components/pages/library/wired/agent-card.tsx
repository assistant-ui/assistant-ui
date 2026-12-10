"use client";

import { useState } from "react";
import {
  AgentCard,
  type AgentSkill,
} from "@/components/assistant-ui/elements/agent-card";
import { WiredThread, useWiredStatus } from "./wired-thread";

type Find = {
  prompt: string;
  lead: string;
  agent: {
    name: string;
    description: string;
    provider: string;
    version: string;
    model: string;
    endpoint: string;
    skills: readonly AgentSkill[];
  };
  reply: string;
};

const FINDS: readonly [Find, ...Find[]] = [
  {
    prompt: "Find an agent to fix issues",
    lead: "This one works through an issue queue end to end.",
    agent: {
      name: "Maintainer",
      description:
        "Reproduces the report, writes the fix, and opens the pull request.",
      provider: "assistant-ui",
      version: "1.4.0",
      model: "opus",
      endpoint: "https://agents.example.com/a2a",
      skills: [
        { name: "triage", description: "Read an issue and label it" },
        { name: "repro", description: "Build a minimal reproduction" },
        { name: "patch", description: "Open a PR with the fix" },
      ],
    },
    reply: "Maintainer is connected. Point it at an issue to start.",
  },
  {
    prompt: "Find an agent for bookkeeping",
    lead: "This one reconciles your books every month.",
    agent: {
      name: "Ledger",
      description:
        "Matches bank lines to invoices and flags anything that does not add up.",
      provider: "Northwind Finance",
      version: "0.9.2",
      model: "sonnet",
      endpoint: "https://ledger.example.com/a2a",
      skills: [
        { name: "reconcile", description: "Match payments to invoices" },
        { name: "flag", description: "List lines that do not match" },
      ],
    },
    reply: "Ledger is connected. It will run its first match tonight.",
  },
  {
    prompt: "Find an agent to translate docs",
    lead: "This one keeps translated docs in step with the English ones.",
    agent: {
      name: "Polyglot",
      description:
        "Translates changed pages into 8 languages and keeps code blocks as they are.",
      provider: "Lingo Works",
      version: "2.1.0",
      model: "haiku",
      endpoint: "https://polyglot.example.com/a2a",
      skills: [
        { name: "translate", description: "Translate a page" },
        { name: "sync", description: "Find pages that drifted" },
        { name: "glossary", description: "Keep product terms fixed" },
      ],
    },
    reply: "Polyglot is connected. It found 23 pages to bring up to date.",
  },
];

const findFor = (prompt: string): Find =>
  FINDS.find((entry) => entry.prompt === prompt) ?? FINDS[0];

const STATUS = {
  idle: ["Waiting", "No agent has been looked up yet."],
  found: ["Found", "The card shows what the agent can do before you add it."],
  connected: ["Connected", "The agent is added and ready to take work."],
} as const;

/** Ask for an agent that can do a job, read its card, and connect it. */
export function WiredAgentCard() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    find: Find;
    connected: boolean;
  } | null>(null);
  const phase = !run ? "idle" : run.connected ? "connected" : "found";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={FINDS.map((entry) => entry.prompt)}
      placeholder="Or describe the agent you need"
      hint="Ask for an agent that can do a job, and the closest match comes back."
      prompt={run?.prompt ?? null}
      running={false}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          find: findFor(prompt),
          connected: false,
        })
      }
      onStop={() => undefined}
    >
      {run && (
        <>
          <p className="text-sm leading-relaxed">
            {run.find.prompt === run.prompt
              ? run.find.lead
              : `Nothing matched that exactly. ${run.find.lead}`}
          </p>
          <AgentCard
            {...run.find.agent}
            connected={run.connected}
            onConnect={() =>
              setRun((current) => current && { ...current, connected: true })
            }
          />
          {run.connected && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.find.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
