"use client";

import { ArtifactCard } from "@/components/assistant-ui/elements/artifact-card";
import { ChatPanelAssistantMessage } from "@/components/assistant-ui/elements/chat-panel";
import { ClaudeLogo } from "@/components/assistant-ui/elements/logos";
import { MessageActions } from "@/components/assistant-ui/elements/message-actions";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { cn } from "@/lib/utils";
import {
  card,
  PromptCard,
  promptLength,
  revealed,
  TYPE_STEP,
  useSceneClock,
  wordCount,
  words,
  type PromptPart,
} from "./stage";

const CHAT_PROMPT: PromptPart[] = [
  "Ask ",
  {
    name: "Claude",
    icon: <ClaudeLogo className="size-full" />,
    color: "#D97757",
  },
  " to turn this week's merged PRs into release notes.",
];

const CHAT_REPLY =
  "Nine PRs merged this week. The headline is drafts that survive a thread switch; the rest are fixes to streaming and attachments.";

/** A Claude thread in back, with a reply, an Artifact Card and Message Actions; the Composer in front. */
export function ChatScene() {
  const sendAt = 400 + promptLength(CHAT_PROMPT) * TYPE_STEP + 300;
  const streamFrom = sendAt + 900;
  const streamEnd = streamFrom + wordCount(CHAT_REPLY) * 55;
  const artifactEnd = streamEnd + 2200;
  const t = useSceneClock(artifactEnd + 200);
  const sent = t >= sendAt;
  const thinking = sent && t < streamFrom;
  const replyWords = revealed(t, streamFrom, 55, wordCount(CHAT_REPLY));
  const artifact = t >= streamEnd;
  const done = t >= artifactEnd;

  return (
    <>
      <div
        className={cn(
          card,
          "absolute top-4 right-4 left-14 flex h-[16.5rem] flex-col overflow-hidden rounded-(--radius-thread)",
        )}
      >
        <div className="border-foreground/10 flex items-center gap-2 border-b px-4 py-2.5 text-[12px]">
          <ClaudeLogo className="size-3.5" />
          <span className="font-medium">Claude</span>
          <span className="text-muted-foreground">Release notes</span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          {thinking ? (
            <ThinkingIndicator
              label="Reading 9 pull requests"
              className="text-xs"
            />
          ) : null}
          {replyWords > 0 ? (
            <ChatPanelAssistantMessage className="max-w-[92%]">
              {words(CHAT_REPLY, replyWords)}
            </ChatPanelAssistantMessage>
          ) : null}
          {artifact ? (
            <ArtifactCard
              className="fade-in slide-in-from-bottom-1 animate-in max-w-[17rem] self-end duration-300"
              title="Release notes · v0.14"
              meta="Document · just now"
              generating={!done}
              words={revealed(t, streamEnd, 12, 180)}
            />
          ) : null}
          {done ? (
            <div
              inert
              className="fade-in animate-in -ms-1.5 self-end duration-300"
            >
              <MessageActions
                copied={false}
                reaction={null}
                regenerating={false}
                onCopy={() => undefined}
                onReactionChange={() => undefined}
                onRegenerate={() => undefined}
                onMore={() => undefined}
              />
            </div>
          ) : null}
        </div>
      </div>
      <PromptCard
        className="absolute bottom-4 left-4 w-[calc(100%-2rem)] max-w-[19rem]"
        parts={CHAT_PROMPT}
        t={t}
        typeFrom={400}
        sendAt={sendAt}
        busyUntil={artifactEnd}
      />
    </>
  );
}
