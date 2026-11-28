"use client";

import Link from "next/link";
import { ArrowRightIcon, CheckIcon, CopyIcon } from "lucide-react";
import { Variant, Variants } from "@assistant-ui/variants";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

type SkillExample = {
  prompt: string;
  /** Slugs in the Library's Examples tab. */
  apps: readonly [string, string][];
  without: string;
  withSkill: string;
};

const EXAMPLES: Record<string, SkillExample> = {
  "assistant-ui": {
    prompt: "Add an AI chat to this app with assistant-ui.",
    apps: [
      ["default", "Default"],
      ["minimal", "Minimal"],
    ],
    without: "Guesses at the API from memory and mixes old and new versions.",
    withSkill:
      "Picks the right skill for each step and follows the current API.",
  },
  cloud: {
    prompt:
      "Save my chat threads with Assistant Cloud so they survive a reload.",
    apps: [
      ["cloud", "Cloud"],
      ["cloud-clerk", "Cloud + Clerk"],
      ["with-cloud", "Cloud Example"],
    ],
    without: "Builds its own thread storage, or wires Cloud without sign-in.",
    withSkill:
      "Connects Assistant Cloud with threads, auth and telemetry set up.",
  },
  copilots: {
    prompt: "Let the assistant fill in this form and read what is on the page.",
    apps: [
      ["with-react-hook-form", "React Hook Form"],
      ["with-interactables", "Interactables"],
    ],
    without: "Pastes page content into the prompt by hand.",
    withSkill:
      "Registers the page's state and actions so the assistant can use them.",
  },
  elements: {
    prompt:
      "Add the Thread and a tool call card from the assistant-ui registry.",
    apps: [
      ["default", "Default"],
      ["with-chain-of-thought", "Chain of Thought"],
    ],
    without: "Writes chat components from scratch.",
    withSkill: "Installs the styled elements and adjusts them in place.",
  },
  "generative-ui": {
    prompt: "Let the model answer with cards and charts instead of plain text.",
    apps: [
      ["with-generative-ui", "Generative UI"],
      ["with-openui", "OpenUI"],
    ],
    without: "Hand-writes one component per tool.",
    withSkill: "Gives the model a component vocabulary to compose from.",
  },
  ink: {
    prompt: "Build a terminal chat for this CLI with React Ink.",
    apps: [["with-react-ink", "React Ink"]],
    without: "Tries to reuse the web components in the terminal.",
    withSkill: "Uses the Ink primitives and ANSI markdown.",
  },
  markdown: {
    prompt:
      "Render assistant messages as Markdown with code highlighting and math.",
    apps: [["default", "Default"]],
    without: "Prints raw Markdown or adds an unrelated renderer.",
    withSkill: "Wires the markdown text part with code, math and diagrams.",
  },
  observability: {
    prompt: "Trace my chat route with Langfuse and show the trace in the UI.",
    apps: [["waterfall", "Waterfall"]],
    without: "Adds logging that the UI cannot show.",
    withSkill: "Instruments the route and renders the spans as a waterfall.",
  },
  primitives: {
    prompt: "Build a custom message bubble and composer from the primitives.",
    apps: [
      ["minimal", "Minimal"],
      ["with-custom-thread-list", "Custom Thread List"],
    ],
    without: "Fights the styled components to change their layout.",
    withSkill: "Composes the unstyled parts into your own design.",
  },
  "react-mcp": {
    prompt: "Let users add their own MCP servers from the chat settings.",
    apps: [
      ["mcp", "MCP"],
      ["with-mcp", "MCP example"],
    ],
    without: "Hard-codes one server on the backend.",
    withSkill: "Adds a user-managed list of browser MCP servers.",
  },
  "react-native": {
    prompt: "Add an assistant-ui chat screen to this Expo app.",
    apps: [["with-expo", "Expo"]],
    without: "Imports web components that do not run on a phone.",
    withSkill: "Uses the React Native package and its elements.",
  },
  runtime: {
    prompt: "Connect the chat to my own backend and message store.",
    apps: [
      ["with-external-store", "External Store"],
      ["recipe-own-backend", "Own backend"],
    ],
    without: "Keeps chat state in ad hoc React state.",
    withSkill: "Picks the right runtime and wires its adapters.",
  },
  setup: {
    prompt:
      "Install assistant-ui in this Next.js app and connect it to the AI SDK.",
    apps: [
      ["default", "Default"],
      ["with-ai-sdk-v7", "AI SDK v7"],
      ["langchain", "LangChain"],
    ],
    without: "Installs packages by hand and misses the CLI steps.",
    withSkill: "Runs the CLI and picks the runtime that fits your backend.",
  },
  streaming: {
    prompt: "Make my chat route resumable after a dropped connection.",
    apps: [
      ["with-resumable-stream", "Resumable Stream"],
      ["with-assistant-transport", "Assistant Transport"],
    ],
    without: "Invents a streaming format the client cannot read.",
    withSkill: "Uses the assistant-stream protocols and helpers.",
  },
  "thread-list": {
    prompt: "Add a sidebar with past conversations and a new chat button.",
    apps: [
      ["with-custom-thread-list", "Custom Thread List"],
      ["recipe-chat-history", "Chat history"],
    ],
    without: "Builds a list that is not connected to the runtime.",
    withSkill: "Adds the runtime-backed thread list and sidebar.",
  },
  tools: {
    prompt:
      "Add a weather tool and show its result as a card, with approval first.",
    apps: [
      ["recipe-tool-ui", "Tool UI"],
      ["recipe-tool-approval", "Tool approval"],
    ],
    without: "Shows tool calls as raw JSON.",
    withSkill: "Defines the tool and renders its call, result and approval.",
  },
  update: {
    prompt: "Upgrade this app to the latest assistant-ui and AI SDK.",
    apps: [["with-ai-sdk-v7", "AI SDK v7"]],
    without: "Bumps versions and leaves broken imports.",
    withSkill: "Runs the codemods and applies each migration in order.",
  },
};

const label = "text-muted-foreground text-[13px]";

function Prompt({ text }: { text: string }) {
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  return (
    <div className="border-foreground/10 bg-foreground/[0.025] rounded-control flex items-center gap-2 border ps-3 pe-1.5">
      <p className="min-w-0 flex-1 py-2 text-sm">{text}</p>
      <button
        type="button"
        aria-label="Copy the prompt"
        onClick={() => copyToClipboard(text)}
        className="text-muted-foreground hover:text-foreground grid size-7 shrink-0 place-items-center rounded-sm transition-colors"
      >
        {isCopied ? (
          <CheckIcon className="size-3.5" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </button>
    </div>
  );
}

function Apps({ apps }: { apps: SkillExample["apps"] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {apps.map(([slug, title]) => (
        <Link
          key={slug}
          href={`/library/examples/${slug}`}
          className="border-foreground/10 hover:bg-foreground/[0.04] rounded-control flex h-8 items-center gap-1.5 border px-3 text-sm transition-colors"
        >
          {title}
          <ArrowRightIcon className="text-muted-foreground size-3.5" />
        </Link>
      ))}
    </div>
  );
}

export function SkillExample({ name }: { name: string }) {
  const example = EXAMPLES[name];
  if (!example) return null;

  return (
    <div className="max-w-3xl">
      <Variants id="skill-example" label="Skill example" default="prompt">
        <Variant id="prompt" label="Sample prompt">
          <p className={label}>Try asking your agent</p>
          <div className="mt-1.5">
            <Prompt text={example.prompt} />
          </div>
        </Variant>
        <Variant id="apps" label="Example apps">
          <p className={label}>See it in an example app</p>
          <div className="mt-1.5">
            <Apps apps={example.apps} />
          </div>
        </Variant>
        <Variant id="both" label="Prompt and apps">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className={label}>Try asking your agent</p>
              <div className="mt-1.5">
                <Prompt text={example.prompt} />
              </div>
            </div>
            <div>
              <p className={label}>See it in an example app</p>
              <div className="mt-1.5">
                <Apps apps={example.apps} />
              </div>
            </div>
          </div>
        </Variant>
        <Variant id="before-after" label="Without and with">
          <dl className="border-foreground/10 rounded-control grid border text-sm sm:grid-cols-2">
            <div className="border-foreground/10 border-b p-3 sm:border-e sm:border-b-0">
              <dt className={label}>Without the skill</dt>
              <dd className="mt-1">{example.without}</dd>
            </div>
            <div className="p-3">
              <dt className={label}>With the skill</dt>
              <dd className="mt-1">{example.withSkill}</dd>
            </div>
          </dl>
        </Variant>
      </Variants>
    </div>
  );
}
