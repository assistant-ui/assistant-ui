"use client";

import { useMemo, useState } from "react";
import type { ThreadMessage, ToolCallTiming } from "@assistant-ui/core";
import { useExternalMessageConverter } from "@assistant-ui/core/react";
import { useShallowStable } from "@assistant-ui/store/internal";
import { resource, useResources, withKey } from "@assistant-ui/tap";
import {
  useChannel,
  useMessages,
  type AnyStream,
  type SubagentDiscoverySnapshot,
} from "@langchain/react";
import {
  attachSubagentTranscripts,
  type AttachMemo,
  createAttachMemo,
  type SubagentTranscript,
} from "./attachSubagentTranscripts";
import {
  convertLangChainBaseMessage,
  createLangChainMetadataKey,
  type LangChainMessageConverterMetadata,
} from "./convertMessages";
import { groupUIMessagesByParent } from "./converter";
import { useLangChainStreamingTiming } from "./streamingTiming";
import type { LangChainBaseMessage, UIMessage } from "./types";
import {
  createUIFoldMemo,
  foldUIUpdates,
  mergeUIMessages,
  UI_CUSTOM_CHANNELS,
} from "./uiMessages";

export const MAX_SUBAGENT_DEPTH = 16;

type SubagentMessages = {
  readonly messages: readonly ThreadMessage[];
  readonly timing: ToolCallTiming | undefined;
  readonly ui: readonly UIMessage[];
};

type TranscriptCache = {
  memos: Map<string, AttachMemo>;
  transcripts: ReadonlyMap<string, SubagentTranscript>;
};

const createTranscriptCache = (): TranscriptCache => ({
  memos: new Map(),
  transcripts: new Map(),
});

const mergeLiveUIMessages = (
  uiMessagesByParent: Map<string, UIMessage[]>,
  liveUiMessages: readonly UIMessage[],
) => {
  const merged = new Map(uiMessagesByParent);
  for (const [parentId, messages] of groupUIMessagesByParent<UIMessage>(
    liveUiMessages,
  )) {
    merged.set(parentId, mergeUIMessages(messages, merged.get(parentId)));
  }
  return merged;
};

function useSubagentMessages(
  stream: AnyStream,
  subagent: SubagentDiscoverySnapshot,
  rootUiMessagesByParent: Map<string, UIMessage[]>,
): SubagentMessages {
  const messages = useMessages(stream, subagent) as LangChainBaseMessage[];
  const events = useChannel(stream, UI_CUSTOM_CHANNELS, subagent, {
    subgraphs: true,
  });
  const [uiFoldMemo] = useState(createUIFoldMemo);
  const liveUiMessages = useMemo(
    () => foldUIUpdates(events, uiFoldMemo),
    [events, uiFoldMemo],
  );
  const uiMessagesByParent = useMemo(
    () =>
      liveUiMessages.length === 0
        ? rootUiMessagesByParent
        : mergeLiveUIMessages(rootUiMessagesByParent, liveUiMessages),
    [rootUiMessagesByParent, liveUiMessages],
  );

  const isRunning = subagent.status === "running";
  const messageTiming = useLangChainStreamingTiming(messages, isRunning);
  const [getMetadataKey] = useState(createLangChainMetadataKey);
  const metadata = useMemo<LangChainMessageConverterMetadata>(
    () => ({ uiMessagesByParent, messageTiming }),
    [uiMessagesByParent, messageTiming],
  );
  const converted = useExternalMessageConverter({
    callback: convertLangChainBaseMessage,
    messages,
    isRunning,
    metadata,
    getMetadataKey,
  });
  const transcript = useShallowStable(converted);

  const [watchedRunning] = useState(isRunning);
  const startedAt = subagent.startedAt.getTime();
  const completedAt = subagent.completedAt?.getTime();
  const timing = useMemo(
    () =>
      watchedRunning
        ? { startedAt, ...(completedAt !== undefined && { completedAt }) }
        : undefined,
    [watchedRunning, startedAt, completedAt],
  );

  return useMemo(
    () => ({ messages: transcript, timing, ui: liveUiMessages }),
    [transcript, timing, liveUiMessages],
  );
}

const SubagentMessagesResource = resource(useSubagentMessages);

const sameTranscripts = (
  a: ReadonlyMap<string, SubagentTranscript>,
  b: ReadonlyMap<string, SubagentTranscript>,
) =>
  a.size === b.size &&
  [...b].every(([id, transcript]) => a.get(id) === transcript);

const nestTranscripts = (
  subagents: readonly SubagentDiscoverySnapshot[],
  sources: readonly SubagentMessages[],
  cache: TranscriptCache,
): ReadonlyMap<string, SubagentTranscript> => {
  const sourceById = new Map(
    subagents.map((subagent, index) => [subagent.id, sources[index]!]),
  );
  const childrenByParent = new Map<string, string[]>();
  for (const { id, parentId } of subagents) {
    if (parentId == null) continue;
    const children = childrenByParent.get(parentId);
    if (children) children.push(id);
    else childrenByParent.set(parentId, [id]);
  }

  const previous = cache.transcripts;
  const transcripts = new Map<string, SubagentTranscript>();
  const memos = new Map<string, AttachMemo>();
  const build = (id: string, depth: number) => {
    if (memos.has(id)) return;
    const memo = cache.memos.get(id) ?? createAttachMemo();
    memos.set(id, memo);
    const children =
      depth < MAX_SUBAGENT_DEPTH ? (childrenByParent.get(id) ?? []) : [];
    for (const child of children) build(child, depth + 1);
    const childTranscripts = new Map(
      children.flatMap((child) => {
        const transcript = transcripts.get(child);
        return transcript ? [[child, transcript] as const] : [];
      }),
    );
    const { messages: converted, timing } = sourceById.get(id)!;
    const messages = attachSubagentTranscripts(
      converted,
      childTranscripts,
      memo,
    );
    const before = previous.get(id);
    transcripts.set(
      id,
      before?.messages === messages && before.timing === timing
        ? before
        : { messages, ...(timing && { timing }) },
    );
  };

  for (const { id, parentId } of subagents) {
    if (parentId == null || !sourceById.has(parentId)) build(id, 1);
  }
  for (const { id } of subagents) build(id, MAX_SUBAGENT_DEPTH);

  cache.memos = memos;
  if (!sameTranscripts(previous, transcripts)) cache.transcripts = transcripts;
  return cache.transcripts;
};

export const useSubagentTranscripts = (
  stream: AnyStream,
  uiMessagesByParent: Map<string, UIMessage[]>,
): {
  readonly transcripts: ReadonlyMap<string, SubagentTranscript>;
  readonly ui: readonly UIMessage[];
} => {
  const subagents = [...stream.subagents.values()].filter(
    (subagent) => subagent.depth <= MAX_SUBAGENT_DEPTH,
  );
  const sources = useResources(
    subagents.map((subagent) =>
      withKey(
        subagent.id,
        SubagentMessagesResource(stream, subagent, uiMessagesByParent),
        [subagent, uiMessagesByParent],
      ),
    ),
  );
  const [cache] = useState(createTranscriptCache);
  const tracked = new Set(subagents.map(({ id }) => id));
  const ui = useShallowStable(
    subagents.flatMap((subagent, index) =>
      subagent.parentId == null || !tracked.has(subagent.parentId)
        ? sources[index]!.ui
        : [],
    ),
  );
  return { transcripts: nestTranscripts(subagents, sources, cache), ui };
};
