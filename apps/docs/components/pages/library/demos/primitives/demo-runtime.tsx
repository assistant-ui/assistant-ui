"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  AuiProvider,
  ExportedMessageRepository,
  InMemoryThreadListAdapter,
  Suggestions,
  useAui,
  useAuiState,
  useLocalRuntime,
  useRemoteThreadListRuntime,
  type AttachmentAdapter,
  type ChatModelAdapter,
  type CreateAttachment,
  type ExportedMessageRepositoryItem,
  type FeedbackAdapter,
  type RemoteThreadListAdapter,
  type SuggestionConfig,
  type ThreadAssistantMessagePart,
  type ThreadHistoryAdapter,
  type ThreadMessage,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { createAssistantStream } from "assistant-stream";

export type DemoPart =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | {
      type: "tool-call";
      toolName: string;
      args: Record<string, string>;
      result: string;
    };

export type DemoReply = string | readonly DemoPart[];

export type DemoBranch = {
  id: string;
  parentId: string | null;
  message: ThreadMessageLike;
};

export type DemoThread = {
  id: string;
  title: string;
  messages: readonly ThreadMessageLike[];
};

const CREATED_AT = new Date("2026-11-18T09:30:00Z");

export const DRAFT_QUESTION =
  "My composer draft disappears when I switch threads. Why?";

export const DRAFT_ANSWER =
  "The draft lives in the thread's composer, so switching threads unmounts it. Save the text as it changes and put it back when the thread opens again.";

export const DEMO_MESSAGES: readonly ThreadMessageLike[] = [
  { role: "user", content: DRAFT_QUESTION },
  { role: "assistant", content: DRAFT_ANSWER },
];

export const DEMO_REPLIES: readonly DemoReply[] = [
  "Key the saved draft by thread id, then read it back when the composer first renders. The text survives a switch and a reload.",
  "Clear the saved draft right after a send, so an old message never comes back into an empty composer.",
  "Debounce the save by a few hundred milliseconds. Typing stays smooth and the last keystrokes still land.",
];

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });

const words = (text: string) => text.match(/\S+\s*/g) ?? [];

/** Streams a canned reply a few words at a time, as a model would. */
async function* streamReply(reply: DemoReply, signal: AbortSignal) {
  const parts: readonly DemoPart[] =
    typeof reply === "string" ? [{ type: "text", text: reply }] : reply;
  const done: ThreadAssistantMessagePart[] = [];

  for (const [index, part] of parts.entries()) {
    if (part.type === "tool-call") {
      const call = {
        type: "tool-call" as const,
        toolCallId: `call-${index}`,
        toolName: part.toolName,
        args: part.args,
        argsText: JSON.stringify(part.args),
      };
      yield { content: [...done, call] };
      await sleep(700, signal);
      done.push({ ...call, result: part.result });
      yield { content: [...done] };
      continue;
    }

    let text = "";
    for (const word of words(part.text)) {
      text += word;
      yield { content: [...done, { type: part.type, text }] };
      await sleep(part.type === "reasoning" ? 25 : 35, signal);
    }
    done.push({ type: part.type, text });
  }
}

export type DemoReplies =
  | readonly DemoReply[]
  | ((question: string) => DemoReply);

const lastQuestion = (messages: readonly ThreadMessage[]) =>
  messages
    .findLast((message) => message.role === "user")
    ?.content.map((part) => (part.type === "text" ? part.text : ""))
    .join("") ?? "";

function createChatModel(
  replies: DemoReplies,
  shouldFail: (run: number) => boolean,
): ChatModelAdapter {
  let run = 0;
  return {
    async *run({ abortSignal, messages }) {
      const current = run++;
      const reply =
        typeof replies === "function"
          ? replies(lastQuestion(messages))
          : (replies[current % replies.length] ?? DRAFT_ANSWER);
      if (shouldFail(current)) {
        yield* streamReply("Checking the draft store", abortSignal);
        await sleep(400, abortSignal);
        throw new Error("The connection dropped before the reply finished.");
      }
      yield* streamReply(reply, abortSignal);
    },
  };
}

/** Accepts any file and sends it as-is, since nothing reads it here. */
const attachmentAdapter: AttachmentAdapter = {
  accept: "*",
  async add({ file }) {
    return {
      id: `${file.name}-${file.lastModified}`,
      type: file.type.startsWith("image/") ? "image" : "document",
      name: file.name,
      contentType: file.type,
      file,
      status: { type: "requires-action", reason: "composer-send" },
    };
  },
  async remove() {},
  async send(attachment) {
    return { ...attachment, status: { type: "complete" }, content: [] };
  },
};

const feedbackAdapter: FeedbackAdapter = { submit: () => {} };

const withDate = (message: ThreadMessageLike): ThreadMessageLike => ({
  ...message,
  createdAt: message.createdAt ?? CREATED_AT,
});

function SeedAttachments({
  attachments,
}: {
  attachments: readonly CreateAttachment[];
}) {
  const aui = useAui();
  const seed = useRef(attachments).current;
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    for (const attachment of seed) {
      aui.composer.addAttachment(attachment).catch(() => {});
    }
    return () => {
      aui.composer.clearAttachments().catch(() => {});
    };
  }, [aui, seed, loading]);
  return null;
}

type ModelOptions = {
  /** Canned replies, used in turn, or picked from the question. */
  replies?: DemoReplies;
  /** Which runs, counted from 0, end in an error. */
  fail?: (run: number) => boolean;
};

type DemoRuntimeProps = ModelOptions & {
  /** The thread's opening messages. */
  messages?: readonly ThreadMessageLike[];
  /** A message tree with alternatives; `headId` picks the branch shown. */
  branches?: { items: readonly DemoBranch[]; headId: string };
  /** Lets the composer take files. */
  attachments?: boolean;
  /** Files already in the composer. */
  initialAttachments?: readonly CreateAttachment[];
  /** Prompts for `ThreadPrimitive.Suggestions`. */
  suggestions?: readonly SuggestionConfig[];
  children: ReactNode;
};

const never = () => false;

/**
 * The Library's runtime for the primitive demos: a local runtime that streams
 * canned replies, so every control works without a model.
 */
export function DemoRuntimeProvider(props: DemoRuntimeProps) {
  return (
    <AuiProvider extends={null} config={EMPTY_CONFIG}>
      <DemoRuntime {...props} />
    </AuiProvider>
  );
}

const EMPTY_CONFIG = AuiConfig({});

function DemoRuntime({
  replies = DEMO_REPLIES,
  fail = never,
  messages = DEMO_MESSAGES,
  branches,
  attachments = false,
  initialAttachments,
  suggestions,
  children,
}: DemoRuntimeProps) {
  const [model] = useState(() => createChatModel(replies, fail));
  const [history] = useState<ThreadHistoryAdapter | undefined>(() =>
    branches
      ? {
          load: async () =>
            ExportedMessageRepository.fromBranchableArray(
              branches.items.map(({ id, parentId, message }) => ({
                parentId,
                message: withDate({ ...message, id }),
              })),
              { headId: branches.headId },
            ),
          append: async () => {},
        }
      : undefined,
  );

  const runtime = useLocalRuntime(model, {
    initialMessages: branches ? [] : messages.map(withDate),
    adapters: {
      feedback: feedbackAdapter,
      ...(attachments ? { attachments: attachmentAdapter } : {}),
      ...(history ? { history } : {}),
    },
  });

  const config = useMemo(
    () =>
      AuiConfig(
        suggestions ? { suggestions: Suggestions([...suggestions]) } : {},
      ),
    [suggestions],
  );

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      {initialAttachments && (
        <SeedAttachments attachments={initialAttachments} />
      )}
      {children}
    </AssistantRuntimeProvider>
  );
}

function titleFrom(messages: readonly ThreadMessage[]) {
  const user = messages.find((message) => message.role === "user");
  const text = user?.content
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
  return text ? text.split(/\s+/).slice(0, 5).join(" ") : "New chat";
}

function createThreadList(
  threads: readonly DemoThread[],
  model: ChatModelAdapter,
) {
  const store = new InMemoryThreadListAdapter();
  const saved = new Map<string, ExportedMessageRepositoryItem[]>();
  for (const thread of [...threads].reverse()) {
    void store.initialize(thread.id);
    void store.rename(thread.id, thread.title);
    saved.set(
      thread.id,
      ExportedMessageRepository.fromArray(
        thread.messages.map((message, index) =>
          withDate({ ...message, id: `${thread.id}-${index}` }),
        ),
      ).messages,
    );
  }

  const adapter: RemoteThreadListAdapter = {
    list: () => store.list(),
    rename: (id, title) => store.rename(id, title),
    archive: (id) => store.archive(id),
    unarchive: (id) => store.unarchive(id),
    delete: (id) => {
      saved.delete(id);
      return store.delete(id);
    },
    initialize: (id, options) => store.initialize(id, options),
    fetch: (id) => store.fetch(id),
    generateTitle: async (_id, messages) =>
      createAssistantStream((controller) => {
        controller.appendText(titleFrom(messages));
      }),
  };

  function useDemoThreadRuntime() {
    const aui = useAui();
    const history = useMemo<ThreadHistoryAdapter>(
      () => ({
        load: async () => {
          const id = aui.threadListItem.getState().remoteId;
          return { messages: (id && saved.get(id)) || [] };
        },
        append: async (item) => {
          const { remoteId } = await aui.threadListItem.initialize();
          const items = saved.get(remoteId) ?? [];
          saved.set(remoteId, [
            ...items.filter((entry) => entry.message.id !== item.message.id),
            item,
          ]);
        },
      }),
      [aui],
    );
    return useLocalRuntime(model, { adapters: { history } });
  }

  return { adapter, useDemoThreadRuntime };
}

/** A runtime with several threads, each with its own seeded messages. */
export function DemoThreadListRuntimeProvider({
  threads,
  replies = DEMO_REPLIES,
  children,
}: ModelOptions & { threads: readonly DemoThread[]; children: ReactNode }) {
  return (
    <AuiProvider extends={null} config={EMPTY_CONFIG}>
      <DemoThreadListRuntime threads={threads} replies={replies}>
        {children}
      </DemoThreadListRuntime>
    </AuiProvider>
  );
}

function DemoThreadListRuntime({
  threads,
  replies = DEMO_REPLIES,
  children,
}: ModelOptions & { threads: readonly DemoThread[]; children: ReactNode }) {
  const [{ adapter, useDemoThreadRuntime }] = useState(() =>
    createThreadList(threads, createChatModel(replies, never)),
  );
  const [threadId, setThreadId] = useState(threads[0]?.id);
  const runtime = useRemoteThreadListRuntime({
    adapter,
    runtimeHook: useDemoThreadRuntime,
    threadId,
    onThreadIdChange: setThreadId,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
}
