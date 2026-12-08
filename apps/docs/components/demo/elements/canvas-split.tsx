"use client";

import {
  CanvasSplit,
  CanvasSplitBody,
  CanvasSplitDocument,
  CanvasSplitHeader,
  CanvasSplitLine,
  CanvasSplitMessage,
  CanvasSplitThread,
} from "@/components/assistant-ui/elements/canvas-split";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const MESSAGES = [
  {
    id: "a1",
    speaker: "assistant" as const,
    text: "Drafting the 0.14 migration note in the canvas.",
  },
];

const LINES: readonly { text: string; heading?: boolean }[] = [
  { text: "Migrating to 0.14", heading: true },
  {
    text: "The composer now owns its draft.",
  },
  {
    text: "Replace the local draft with `useDraft(threadId)`.",
  },
  { text: "Threads keep their own draft when you switch." },
];

const PHASES = [900, 900, 900, 900, 0] as const;

export function CanvasSplitDemo() {
  const { phase } = useStoryPhases(PHASES);
  const visible = Math.min(phase, LINES.length);

  return (
    <CanvasSplit>
      <CanvasSplitThread>
        {MESSAGES.map((message) => (
          <CanvasSplitMessage key={message.id} speaker={message.speaker}>
            {message.text}
          </CanvasSplitMessage>
        ))}
      </CanvasSplitThread>
      <CanvasSplitDocument>
        <CanvasSplitHeader
          title="migration-0.14.md"
          version={3}
          saved={visible >= LINES.length}
          onCopy={() => undefined}
          onClose={() => undefined}
        />
        <CanvasSplitBody writing={visible < LINES.length}>
          {LINES.slice(0, visible).map((line) => (
            <CanvasSplitLine
              key={line.text}
              {...(line.heading ? { heading: true } : {})}
            >
              {line.text}
            </CanvasSplitLine>
          ))}
        </CanvasSplitBody>
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}
