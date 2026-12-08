"use client";

import { useState } from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerAttachmentChip,
  ComposerAttachments,
  ComposerBar,
  ComposerInput,
  ComposerSend,
  ComposerToolbar,
  type ComposerAttachment,
} from "@/components/assistant-ui/elements/composer";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [900, 900, 900, 0] as const;
const PROGRESS = [18, 62, 100, 100] as const;
export function ComposerAttachmentsLive() {
  const { phase } = useStoryPhases(PHASES);
  const [value, setValue] = useState("");
  const [removed, setRemoved] = useState<string[]>([]);
  const done = phase >= 3;

  const attachments: ComposerAttachment[] = [
    {
      name: "screenshot.png",
      meta: done ? "128 KB" : "uploading",
      state: done ? ("done" as const) : ("uploading" as const),
      progress: PROGRESS[Math.min(phase, 3)] ?? 100,
      kind: "image" as const,
    },
    {
      name: "trace.log",
      meta: "38 KB",
      state: "done" as const,
      kind: "text" as const,
    },
  ].filter((a) => !removed.includes(a.name));

  return (
    <Composer>
      <ComposerBar>
        {attachments.length > 0 && (
          <ComposerAttachments>
            {attachments.map((attachment) => (
              <ComposerAttachmentChip
                key={attachment.name}
                attachment={attachment}
                onRemove={(name) => setRemoved((r) => [...r, name])}
              />
            ))}
          </ComposerAttachments>
        )}
        <ComposerInput
          value={value}
          placeholder="Ask anything"
          onChange={(event) => setValue(event.target.value)}
          onSubmit={() => setValue("")}
        />
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={() => setRemoved([])} />
          </ComposerActions>
          <ComposerActions>
            <ComposerSend
              streaming={false}
              idle={value.length === 0}
              onClick={() => setValue("")}
            />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
const noop = () => {};
function Staged({
  attachments,
  value = "",
}: {
  attachments: ComposerAttachment[];
  value?: string;
}) {
  return (
    <Composer>
      <ComposerBar>
        <ComposerAttachments>
          {attachments.map((attachment) => (
            <ComposerAttachmentChip
              key={attachment.name}
              attachment={attachment}
              onRemove={noop}
            />
          ))}
        </ComposerAttachments>
        <ComposerInput
          value={value}
          placeholder="Ask anything"
          onChange={noop}
          onSubmit={noop}
        />
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={noop} />
          </ComposerActions>
          <ComposerActions>
            <ComposerSend
              streaming={false}
              idle={value.length === 0}
              onClick={noop}
            />
          </ComposerActions>
        </ComposerToolbar>
      </ComposerBar>
    </Composer>
  );
}
export function ComposerAttachmentsUploading() {
  return (
    <Staged
      attachments={[
        {
          name: "screenshot.png",
          meta: "uploading",
          state: "uploading",
          progress: 62,
          kind: "image",
        },
        {
          name: "fixtures.zip",
          meta: "uploading",
          state: "uploading",
          progress: 18,
          kind: "archive",
        },
      ]}
    />
  );
}

export function ComposerAttachmentsFailed() {
  return (
    <Staged
      value="Why does this trace stall at step 4?"
      attachments={[
        {
          name: "trace.log",
          meta: "38 KB",
          state: "done",
          kind: "text",
        },
        {
          name: "heap-snapshot.zip",
          meta: "Too large, max 25 MB",
          state: "error",
          kind: "archive",
        },
      ]}
    />
  );
}

export function ComposerAttachmentsManyFiles() {
  return (
    <Staged
      attachments={[
        { name: "home.png", meta: "212 KB", state: "done", kind: "image" },
        {
          name: "settings.png",
          meta: "184 KB",
          state: "done",
          kind: "image",
        },
        {
          name: "checkout.png",
          meta: "201 KB",
          state: "done",
          kind: "image",
        },
        { name: "server.log", meta: "1.2 MB", state: "done", kind: "text" },
        {
          name: "build-output.zip",
          meta: "4.8 MB",
          state: "done",
          kind: "archive",
        },
      ]}
    />
  );
}

export function ComposerAttachmentsLongName() {
  return (
    <Staged
      attachments={[
        {
          name: "2026-11-03-production-incident-postmortem-final-v3.pdf",
          meta: "2.4 MB",
          state: "done",
          kind: "text",
        },
      ]}
    />
  );
}
