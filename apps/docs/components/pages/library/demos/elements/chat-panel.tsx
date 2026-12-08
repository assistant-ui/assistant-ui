"use client";

import {
  ChatPanel,
  ChatPanelComposer,
  ChatPanelMessages,
  ChatPanelTyping,
  ChatPanelUserMessage,
  ChatPanelAssistantMessage,
} from "@/components/assistant-ui/elements/chat-panel";
import { StreamingText } from "@/components/assistant-ui/elements/streaming-text";
import { useElapsed, useStoryPhases } from "@/components/demo/hooks/use-demo";

const USER_MESSAGE = "Why did my draft disappear?";
const SEGMENTS = [
  {
    text: "Drafts were living in component state, so switching threads reset them. The runtime now keys every draft by thread id and restores it when you come back.",
  },
];
const WORD_COUNT = SEGMENTS[0]!.text.split(" ").length;
const PHASES = [1400, 1500, 3400, 2800] as const;
export function ChatPanelLive() {
  const { phase, running } = useStoryPhases(PHASES);
  const streamTenths = useElapsed(running && phase === 2);
  const count =
    phase < 2
      ? 0
      : phase === 2
        ? Math.min(Math.floor(streamTenths * 0.9), WORD_COUNT)
        : WORD_COUNT;

  return (
    <ChatPanel>
      <ChatPanelMessages>
        <ChatPanelUserMessage>{USER_MESSAGE}</ChatPanelUserMessage>
        {running && phase === 1 && <ChatPanelTyping />}
        {count > 0 && (
          <StreamingText
            segments={SEGMENTS}
            count={count}
            streaming={running && phase === 2 && count < WORD_COUNT}
            className="text-foreground/70 min-h-0 max-w-[85%] self-start text-xs"
          />
        )}
      </ChatPanelMessages>
      <ChatPanelComposer placeholder="Message" onSend={() => undefined} />
    </ChatPanel>
  );
}
const noop = () => {};
const QUESTION = "Why did my draft disappear?";
const ANSWER =
  "Drafts were living in component state, so switching threads reset them. The runtime now keys every draft by thread id and restores it when you come back.";
const STATE_SEGMENTS = [{ text: ANSWER }];
export function ChatPanelEmpty() {
  return (
    <ChatPanel>
      <ChatPanelMessages />
      <ChatPanelComposer placeholder="Message" onSend={noop} />
    </ChatPanel>
  );
}

export function ChatPanelWaiting() {
  return (
    <ChatPanel>
      <ChatPanelMessages>
        <ChatPanelUserMessage>{QUESTION}</ChatPanelUserMessage>
        <ChatPanelTyping />
      </ChatPanelMessages>
      <ChatPanelComposer placeholder="Message" onSend={noop} />
    </ChatPanel>
  );
}

export function ChatPanelStreaming() {
  return (
    <ChatPanel>
      <ChatPanelMessages>
        <ChatPanelUserMessage>{QUESTION}</ChatPanelUserMessage>
        <StreamingText
          segments={STATE_SEGMENTS}
          count={14}
          streaming
          className="text-foreground/70 min-h-0 max-w-[85%] self-start text-xs"
        />
      </ChatPanelMessages>
      <ChatPanelComposer placeholder="Message" onSend={noop} />
    </ChatPanel>
  );
}

export function ChatPanelDisabled() {
  return (
    <ChatPanel>
      <ChatPanelMessages>
        <ChatPanelUserMessage>{QUESTION}</ChatPanelUserMessage>
        <ChatPanelAssistantMessage>{ANSWER}</ChatPanelAssistantMessage>
      </ChatPanelMessages>
      <ChatPanelComposer placeholder="Message" />
    </ChatPanel>
  );
}

export function ChatPanelLongThread() {
  return (
    <ChatPanel>
      <ChatPanelMessages>
        <ChatPanelUserMessage>{QUESTION}</ChatPanelUserMessage>
        <ChatPanelAssistantMessage>{ANSWER}</ChatPanelAssistantMessage>
        <ChatPanelUserMessage>
          Does that cover threads loaded from the server?
        </ChatPanelUserMessage>
        <ChatPanelAssistantMessage>
          Yes. Remote threads use the same key, so a draft written before a
          reload comes back once the thread list hydrates.
        </ChatPanelAssistantMessage>
        <ChatPanelUserMessage>
          And if two tabs edit the same thread?
        </ChatPanelUserMessage>
        <ChatPanelAssistantMessage>
          The last write wins. Each tab saves on blur, so the tab you leave last
          sets the draft the other one sees.
        </ChatPanelAssistantMessage>
      </ChatPanelMessages>
      <ChatPanelComposer placeholder="Message" onSend={noop} />
    </ChatPanel>
  );
}
