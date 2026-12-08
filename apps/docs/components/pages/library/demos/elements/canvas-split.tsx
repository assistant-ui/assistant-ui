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
export function CanvasSplitLive() {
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
const noop = () => {};
const STATE_LINES: readonly { text: string; heading?: boolean }[] = [
  { text: "Migrating to 0.14", heading: true },
  {
    text: "The composer now owns its draft, so `useState` in the parent is no longer read.",
  },
  {
    text: "Replace the local draft with `useDraft(threadId)` and drop the hydrate effect.",
  },
  {
    text: "Threads that switch mid-edit keep their own draft instead of inheriting the last one.",
  },
];
function Thread({ reply }: { reply: string }) {
  return (
    <CanvasSplitThread>
      <CanvasSplitMessage speaker="user">
        Draft the migration note for 0.14
      </CanvasSplitMessage>
      <CanvasSplitMessage speaker="assistant">{reply}</CanvasSplitMessage>
    </CanvasSplitThread>
  );
}
function Lines({
  lines,
}: {
  lines: readonly { text: string; heading?: boolean }[];
}) {
  return lines.map((line) => (
    <CanvasSplitLine
      key={line.text}
      {...(line.heading ? { heading: true } : {})}
    >
      {line.text}
    </CanvasSplitLine>
  ));
}
export function CanvasSplitEmpty() {
  return (
    <CanvasSplit>
      <Thread reply="Opening it in the canvas." />
      <CanvasSplitDocument>
        <CanvasSplitHeader
          title="migration-0.14.md"
          version={1}
          saved={false}
          onCopy={noop}
          onClose={noop}
        />
        <CanvasSplitBody writing />
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}

export function CanvasSplitWriting() {
  return (
    <CanvasSplit>
      <Thread reply="Opened it in the canvas. Editing now." />
      <CanvasSplitDocument>
        <CanvasSplitHeader
          title="migration-0.14.md"
          version={3}
          saved={false}
          onCopy={noop}
          onClose={noop}
        />
        <CanvasSplitBody writing>
          <Lines lines={STATE_LINES.slice(0, 2)} />
        </CanvasSplitBody>
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}

export function CanvasSplitSaved() {
  return (
    <CanvasSplit>
      <Thread reply="Done. The note is saved as version 3." />
      <CanvasSplitDocument>
        <CanvasSplitHeader
          title="migration-0.14.md"
          version={3}
          saved
          onCopy={noop}
          onClose={noop}
        />
        <CanvasSplitBody>
          <Lines lines={STATE_LINES} />
        </CanvasSplitBody>
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}

export function CanvasSplitReadOnly() {
  return (
    <CanvasSplit>
      <Thread reply="Done. The note is saved as version 3." />
      <CanvasSplitDocument>
        <CanvasSplitHeader title="migration-0.14.md" version={3} saved />
        <CanvasSplitBody>
          <Lines lines={STATE_LINES} />
        </CanvasSplitBody>
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}

export function CanvasSplitLongDocument() {
  return (
    <CanvasSplit>
      <Thread reply="Opened it in the canvas with the full upgrade guide." />
      <CanvasSplitDocument>
        <CanvasSplitHeader
          title="migration-0.14-composer-drafts-and-remote-thread-list-upgrade-guide.md"
          version={12}
          saved
          onCopy={noop}
          onClose={noop}
        />
        <CanvasSplitBody>
          <Lines
            lines={[
              ...STATE_LINES,
              { text: "Remote thread lists", heading: true },
              {
                text: "`RemoteThreadListAdapter.list` now returns a cursor. Pass it back to load the next page.",
              },
              {
                text: "Archived threads are excluded by default. Set `includeArchived: true` to keep the old behavior.",
              },
              { text: "Attachments", heading: true },
              {
                text: "`SimpleImageAttachmentAdapter` is now exported from `@assistant-ui/react`. Update the import path.",
              },
              {
                text: "Uploads larger than 20 MB are rejected before the request starts, with a typed error you can show in the composer.",
              },
            ]}
          />
        </CanvasSplitBody>
      </CanvasSplitDocument>
    </CanvasSplit>
  );
}
