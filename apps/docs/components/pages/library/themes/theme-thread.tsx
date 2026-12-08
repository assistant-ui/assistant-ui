"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon } from "lucide-react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerBar,
  ComposerInput,
  ComposerSend,
  ComposerToolbar,
} from "@/components/assistant-ui/elements/composer";
import { ContextDisplayRing } from "@/components/assistant-ui/elements/context-display.aui";
import {
  MessageActions,
  type Reaction,
} from "@/components/assistant-ui/elements/message-actions";
import {
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from "@/components/assistant-ui/elements/reasoning.aui";
import {
  Source,
  SourceIcon,
  SourceTitle,
} from "@/components/assistant-ui/elements/sources.aui";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { TerminalBlock } from "@/components/assistant-ui/elements/terminal-block";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { starterRow, useTicks } from "../demos/wired/wired-thread";

const REPLY_TENTHS = 14;

const SOURCES = [
  {
    url: "https://www.assistant-ui.com/docs/runtimes/custom/local",
    title: "LocalRuntime",
  },
  {
    url: "https://github.com/assistant-ui/assistant-ui",
    title: "assistant-ui on GitHub",
  },
] as const;

const TEST_LINES = [
  "RUN v4.0.5 /apps/docs",
  "✓ composer restores draft on switch (12ms)",
  "✓ composer clears draft after send (9ms)",
  "✓ composer keeps attachments per thread (11ms)",
  "Tests 3 passed (3)",
] as const;

const FOLLOW_UPS = [
  "Add a test for attachments",
  "Write the changeset",
  "Explain the fix",
] as const;

const REPLIES: Record<string, string> = {
  "Add a test for attachments":
    "Added one: it attaches a file, switches threads and back, and expects the file to still be there.",
  "Write the changeset":
    "Wrote a patch changeset for @assistant-ui/react: drafts are kept per thread.",
  "Explain the fix":
    "The draft was held in component state, so it reset with the composer. It now lives on the thread, which outlasts the switch.",
};

function UserMessage({ children }: { children: string }) {
  return (
    <p
      className={cn(
        paper,
        "max-w-[85%] self-end rounded-2xl px-3.5 py-2 text-sm",
      )}
    >
      {children}
    </p>
  );
}

/** A whole conversation, so a theme shows on everything a thread draws: surfaces, text, controls, status colour. */
export function ThemeThread() {
  const [draft, setDraft] = useState("");
  const [toolOpen, setToolOpen] = useState(false);
  const [reaction, setReaction] = useState<Reaction>(null);
  const [copied, setCopied] = useState(false);
  const [turns, setTurns] = useState<readonly string[]>([]);
  const ticks = useTicks(turns.length > 0, 100, turns.length, REPLY_TENTHS);
  const running = turns.length > 0 && ticks < REPLY_TENTHS;
  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller && turns.length > 0)
      scroller.scrollTop = scroller.scrollHeight;
  }, [turns.length, running]);

  const send = (text = draft) => {
    const next = text.trim();
    if (!next || running) return;
    setDraft("");
    setTurns([...turns, next]);
  };
  const used = 31_400 + turns.length * 2_300;

  return (
    <div className="bg-background flex h-full w-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b px-4">
        <Avatar size="sm">
          <AvatarFallback>A</AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          Drafts lost on thread switch
        </span>
        <Badge variant="secondary">Fable 5.2</Badge>
        <Button variant="outline" size="sm">
          <PlusIcon />
          New thread
        </Button>
      </header>
      <div
        ref={scrollerRef}
        className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto [&::-webkit-scrollbar]:hidden"
      >
        <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
          <UserMessage>
            My draft disappears when I switch threads. Can you fix it?
          </UserMessage>
          <div className="flex min-w-0 flex-col items-start gap-3 *:max-w-full">
            <ReasoningRoot className="mb-0">
              <ReasoningTrigger duration={6} />
              <ReasoningContent>
                <ReasoningText>
                  <p>The composer keeps its draft in component state.</p>
                  <p>Switching threads remounts it, so the draft resets.</p>
                  <p>Keying the draft by thread id keeps it.</p>
                </ReasoningText>
              </ReasoningContent>
            </ReasoningRoot>
            <ToolCall
              label="Searched the code"
              activeLabel="Searching the code"
              query="useState draft"
              request={'{ "query": "useState draft", "path": "src/composer" }'}
              result="composer-draft.ts:14  const [draft, setDraft] = useState('')"
              running={false}
              failed={false}
              open={toolOpen}
              onOpenChange={setToolOpen}
            />
            <p className="text-sm leading-relaxed">
              Found it. The draft lived in the composer, so it reset on every
              switch. I moved it onto the thread and ran the tests:
            </p>
            <TerminalBlock
              cwd="~/assistant-ui"
              command="pnpm vitest run composer"
              lines={TEST_LINES}
              visibleCount={TEST_LINES.length}
              done
              exitCode={0}
              durationMs={1840}
              className="w-full"
            />
            <div className="flex flex-wrap gap-1.5">
              {SOURCES.map((source) => (
                <Source key={source.url} href={source.url}>
                  <SourceIcon url={source.url} />
                  <SourceTitle>{source.title}</SourceTitle>
                </Source>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">Apply the fix</Button>
              <Button size="sm" variant="secondary">
                Show the diff
              </Button>
              <Button size="sm" variant="destructive">
                Discard
              </Button>
            </div>
            <MessageActions
              copied={copied}
              reaction={reaction}
              regenerating={false}
              onCopy={() => setCopied(true)}
              onReactionChange={setReaction}
              onRegenerate={() => undefined}
              onMore={() => undefined}
              className="-ms-1.5"
            />
          </div>
          {turns.map((turn, index) => {
            const last = index === turns.length - 1;
            return (
              <div key={`${index}-${turn}`} className="contents">
                <UserMessage>{turn}</UserMessage>
                {last && running ? (
                  <ThinkingIndicator label="Writing" />
                ) : (
                  <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                    {REPLIES[turn] ?? "Done. Anything else on this thread?"}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <Composer className="mx-auto flex max-w-xl shrink-0 flex-col items-center gap-3 px-4 pb-4">
        {!running && (
          <Suggestions
            suggestions={FOLLOW_UPS}
            selectedSuggestion={null}
            cycle={0}
            onSuggestion={send}
            className={starterRow}
          />
        )}
        <ComposerBar className="shadow-sm">
          <ComposerInput
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onSubmit={() => send()}
            placeholder="Reply to the assistant"
            aria-label="Message"
            className="min-h-8"
          />
          <ComposerToolbar>
            <ComposerActions>
              <ComposerAttachButton onClick={() => undefined} />
            </ComposerActions>
            <ComposerActions>
              <ContextDisplayRing
                modelContextWindow={128_000}
                usage={{
                  totalTokens: used,
                  inputTokens: used - 4_200,
                  outputTokens: 4_200,
                }}
                side="top"
              />
              <ComposerSend
                streaming={running}
                idle={draft.trim() === ""}
                onClick={() => send()}
              />
            </ComposerActions>
          </ComposerToolbar>
        </ComposerBar>
      </Composer>
    </div>
  );
}
