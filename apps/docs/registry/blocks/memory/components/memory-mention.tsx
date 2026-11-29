"use client";

import {
  defaultDirectiveFormatter,
  type TextMessagePartComponent,
} from "@assistant-ui/react";
import { BrainIcon } from "lucide-react";

/** A memory picked with @, drawn as a blue pill like the Memory element's new chips. */
export function MemoryMention({ id, label }: { id: string; label: string }) {
  return (
    <span
      data-memory-id={id}
      className="inline-flex items-center gap-1 rounded-full bg-blue-500/12 px-2 py-0.5 align-baseline text-xs text-blue-700 dark:bg-blue-400/15 dark:text-blue-300"
    >
      <BrainIcon aria-hidden className="size-3" />
      {label}
    </span>
  );
}

/** Your message, with each `:memory[…]{name=…}` it carries drawn as a pill. */
export const MessageWithMentions: TextMessagePartComponent = ({ text }) =>
  defaultDirectiveFormatter.parse(text).map((segment, index) =>
    segment.kind === "text" ? (
      <span key={index} className="whitespace-pre-wrap">
        {segment.text}
      </span>
    ) : (
      <MemoryMention key={index} id={segment.id} label={segment.label} />
    ),
  );
