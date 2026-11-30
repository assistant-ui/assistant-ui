"use client";

import {
  AssistantRuntimeProvider,
  AttachmentPrimitive,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type AttachmentAdapter,
  type ChatModelAdapter,
  type DictationAdapter,
  type ThreadMessageLike,
  type TriggerAdapter,
  type TriggerItem,
} from "@assistant-ui/react";
import {
  ArrowUpIcon,
  ChevronLeftIcon,
  MicIcon,
  PaperclipIcon,
  QuoteIcon,
  SquareIcon,
  XIcon,
} from "lucide-react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  field,
  ghostButton,
  inkButton,
  live,
  mono,
  paper,
  ShimmerLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

function streamingModel(reply: (asked: string) => string): ChatModelAdapter {
  return {
    async *run({ messages, abortSignal }) {
      const last = messages.at(-1);
      const asked =
        last?.content.find((part) => part.type === "text")?.text ?? "";
      let text = "";
      for (const word of reply(asked).split(/(?<= )/)) {
        await wait(60, abortSignal);
        if (abortSignal.aborted) return;
        text += word;
        yield { content: [{ type: "text", text }] };
      }
    },
  };
}

const sendButton = cn(
  inkButton,
  "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30 [&_svg]:size-4",
);

const iconButton = cn(
  ghostButton,
  "size-8 shrink-0 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4",
);

const inputClass =
  "placeholder:text-muted-foreground max-h-24 min-h-8 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[13.5px] outline-none disabled:opacity-60";

function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        field,
        "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
      )}
    >
      {children}
    </div>
  );
}

function SendOrStop() {
  return (
    <>
      <AuiIf condition={(s) => !s.thread.isRunning}>
        <ComposerPrimitive.Send aria-label="Send" className={sendButton}>
          <ArrowUpIcon aria-hidden />
        </ComposerPrimitive.Send>
      </AuiIf>
      <AuiIf condition={(s) => s.thread.isRunning}>
        <ComposerPrimitive.Cancel aria-label="Stop" className={sendButton}>
          <SquareIcon aria-hidden className="size-3! fill-current" />
        </ComposerPrimitive.Cancel>
      </AuiIf>
    </>
  );
}

/* Basics: input, send and stop, attachments, drop zone, quote */

const QUOTED =
  "Rotate the signing key every 90 days and keep the old one valid for a day.";

const BASICS_INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "How often should we rotate API keys?",
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "a1",
    role: "assistant",
    content: `${QUOTED} That overlap lets running clients pick up the new key.`,
    createdAt: new Date("2026-03-02T09:00:04Z"),
  },
];

const basicsModel = streamingModel(
  () =>
    "A day of overlap covers clients that cache keys for a few hours. Shorten it if every client reloads its config on deploy.",
);

function createAttachmentAdapter(): AttachmentAdapter {
  let count = 0;
  return {
    accept: "*",
    async add({ file }) {
      count += 1;
      return {
        id: `file-${count}`,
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
}

function SeedQuote() {
  const aui = useAui();
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    aui.composer().setQuote({ text: QUOTED, messageId: "a1" });
  }, [aui, loading]);
  return null;
}

function AttachmentChip() {
  return (
    <AttachmentPrimitive.Root className="bg-background dark:bg-foreground/[0.06] border-border/60 flex max-w-44 items-center gap-1.5 rounded-lg border py-0.5 ps-1.5 pe-0.5">
      <AttachmentPrimitive.unstable_Thumb
        aria-hidden
        className={cn(mono, "text-muted-foreground")}
      />
      <span className="min-w-0 flex-1 truncate text-xs">
        <AttachmentPrimitive.Name />
      </span>
      <AttachmentPrimitive.Remove
        aria-label="Remove file"
        className={cn(ghostButton, "size-5 shrink-0 [&_svg]:size-3")}
      >
        <XIcon aria-hidden />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

export function ComposerPrimitiveDemo() {
  const [attachments] = useState(createAttachmentAdapter);
  const runtime = useLocalRuntime(basicsModel, {
    initialMessages: BASICS_INITIAL,
    adapters: { attachments },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SeedQuote />
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[440px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root className="flex flex-col items-end gap-1">
                  <MessagePrimitive.Quote>
                    {({ text }) => (
                      <p className="text-muted-foreground border-foreground/15 max-w-[85%] border-s-2 ps-2 text-xs leading-relaxed">
                        {text}
                      </p>
                    )}
                  </MessagePrimitive.Quote>
                  <UserBubble>
                    <MessagePrimitive.Parts />
                  </UserBubble>
                </MessagePrimitive.Root>
              ) : (
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
            <ComposerPrimitive.AttachmentDropzone className="group/drop rounded-2xl">
              <ComposerPrimitive.Root
                className={cn(
                  field,
                  "flex flex-col gap-2 rounded-2xl p-2 transition-colors motion-reduce:transition-none",
                  "group-data-[dragging]/drop:bg-blue-500/[0.06] group-data-[dragging]/drop:outline-1 group-data-[dragging]/drop:outline-blue-500/50 group-data-[dragging]/drop:outline-dashed",
                )}
              >
                <ComposerPrimitive.Quote className="bg-background dark:bg-foreground/[0.06] flex items-start gap-2 rounded-xl px-2.5 py-2">
                  <QuoteIcon
                    aria-hidden
                    className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
                  />
                  <ComposerPrimitive.QuoteText className="text-muted-foreground line-clamp-2 flex-1 text-xs leading-relaxed" />
                  <ComposerPrimitive.QuoteDismiss
                    aria-label="Remove quote"
                    className={cn(
                      ghostButton,
                      "size-5 shrink-0 [&_svg]:size-3",
                    )}
                  >
                    <XIcon aria-hidden />
                  </ComposerPrimitive.QuoteDismiss>
                </ComposerPrimitive.Quote>
                <div
                  role="list"
                  aria-label="Files to send"
                  className="flex flex-wrap gap-1.5 empty:hidden"
                >
                  <ComposerPrimitive.Attachments>
                    {() => (
                      <div role="listitem">
                        <AttachmentChip />
                      </div>
                    )}
                  </ComposerPrimitive.Attachments>
                </div>
                <div className="flex items-end gap-1">
                  <ComposerPrimitive.AddAttachment
                    multiple
                    aria-label="Add files"
                    className={iconButton}
                  >
                    <PaperclipIcon aria-hidden />
                  </ComposerPrimitive.AddAttachment>
                  <ComposerPrimitive.Input
                    rows={1}
                    aria-label="Message"
                    placeholder="Reply, or drop a file here"
                    className={inputClass}
                  />
                  <SendOrStop />
                </div>
              </ComposerPrimitive.Root>
            </ComposerPrimitive.AttachmentDropzone>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

/* Dictation: a scripted speech-to-text session */

const SPOKEN = "Remind me to send the contract to Priya on Thursday";

function createDictationAdapter(): DictationAdapter {
  return {
    listen() {
      const onStart = new Set<() => void>();
      const onSpeech = new Set<(result: DictationAdapter.Result) => void>();
      const onEnd = new Set<(result: DictationAdapter.Result) => void>();
      const words = SPOKEN.split(" ");
      let heard = 0;
      let timer: ReturnType<typeof setInterval> | undefined;

      const transcript = () => words.slice(0, heard).join(" ");
      const finish = (reason: "stopped" | "cancelled") => {
        if (session.status.type === "ended") return;
        clearInterval(timer);
        if (reason === "stopped" && heard > 0) {
          const result = { transcript: transcript(), isFinal: true };
          for (const callback of onSpeech) callback(result);
          for (const callback of onEnd) callback({ transcript: transcript() });
        }
        session.status = { type: "ended", reason };
      };

      const session: DictationAdapter.Session = {
        status: { type: "starting" },
        stop: async () => finish("stopped"),
        cancel: () => finish("cancelled"),
        onSpeechStart: (callback) => {
          onStart.add(callback);
          return () => {
            onStart.delete(callback);
          };
        },
        onSpeech: (callback) => {
          onSpeech.add(callback);
          return () => {
            onSpeech.delete(callback);
          };
        },
        onSpeechEnd: (callback) => {
          onEnd.add(callback);
          return () => {
            onEnd.delete(callback);
          };
        },
      };

      timer = setInterval(() => {
        if (session.status.type === "starting") {
          session.status = { type: "running" };
          for (const callback of onStart) callback();
          return;
        }
        if (heard >= words.length) {
          finish("stopped");
          return;
        }
        heard += 1;
        const result = { transcript: transcript(), isFinal: false };
        for (const callback of onSpeech) callback(result);
      }, 260);

      return session;
    },
  };
}

const dictationModel = streamingModel(
  () => "Done. I will remind you on Thursday at 9:00.",
);

export function ComposerDictationPrimitiveDemo() {
  const [dictation] = useState(createDictationAdapter);
  const runtime = useLocalRuntime(dictationModel, {
    adapters: { dictation },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[300px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <p className="text-muted-foreground m-auto max-w-64 text-center text-xs leading-relaxed">
              Press the microphone to dictate. The words are scripted, so no
              microphone is used.
            </p>
          </AuiIf>
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root className="flex justify-end">
                  <UserBubble>
                    <MessagePrimitive.Parts />
                  </UserBubble>
                </MessagePrimitive.Root>
              ) : (
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto flex flex-col gap-1.5 pt-2 pb-4">
            <AuiIf condition={(s) => s.composer.dictation != null}>
              <p
                role="status"
                className="flex min-h-4 items-center gap-1.5 px-1 text-xs"
              >
                <span
                  aria-hidden
                  className="size-1.5 animate-pulse rounded-full bg-blue-500 motion-reduce:animate-none dark:bg-blue-400"
                />
                <ShimmerLabel className="text-muted-foreground">
                  Listening
                </ShimmerLabel>
                <ComposerPrimitive.DictationTranscript
                  className={cn(live, "truncate")}
                />
              </p>
            </AuiIf>
            <ComposerPrimitive.Root
              className={cn(field, "flex items-end gap-1 rounded-2xl p-2")}
            >
              <ComposerPrimitive.Input
                rows={1}
                aria-label="Message"
                placeholder="Type or dictate"
                className={inputClass}
              />
              <AuiIf condition={(s) => s.composer.dictation == null}>
                <ComposerPrimitive.Dictate
                  aria-label="Start dictation"
                  className={iconButton}
                >
                  <MicIcon aria-hidden />
                </ComposerPrimitive.Dictate>
              </AuiIf>
              <AuiIf condition={(s) => s.composer.dictation != null}>
                <ComposerPrimitive.StopDictation
                  aria-label="Stop dictation"
                  className={cn(iconButton, live)}
                >
                  <SquareIcon aria-hidden className="size-3! fill-current" />
                </ComposerPrimitive.StopDictation>
              </AuiIf>
              <SendOrStop />
            </ComposerPrimitive.Root>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

/* Triggers: @ mentions insert a directive, / commands run an action */

const PEOPLE: TriggerItem[] = [
  { id: "priya", type: "person", label: "Priya Shah", description: "Legal" },
  { id: "tomas", type: "person", label: "Tomás Ruiz", description: "Finance" },
  { id: "mei", type: "person", label: "Mei Lin", description: "Design" },
];

const FILES: TriggerItem[] = [
  { id: "contract", type: "file", label: "contract-v3.pdf" },
  { id: "budget", type: "file", label: "budget-2026.xlsx" },
];

const COMMANDS: TriggerItem[] = [
  {
    id: "summarize",
    type: "command",
    label: "summarize",
    description: "Summarize the thread",
  },
  {
    id: "translate",
    type: "command",
    label: "translate",
    description: "Translate the last reply",
  },
  {
    id: "clear",
    type: "command",
    label: "clear",
    description: "Clear the draft",
  },
];

const matches = (item: TriggerItem, query: string) =>
  item.label.toLowerCase().includes(query.toLowerCase());

const mentionAdapter: TriggerAdapter = {
  categories: () => [
    { id: "people", label: "People" },
    { id: "files", label: "Files" },
  ],
  categoryItems: (id) => (id === "people" ? PEOPLE : FILES),
  search: (query) =>
    [...PEOPLE, ...FILES].filter((item) => matches(item, query)),
};

const commandAdapter: TriggerAdapter = {
  categories: () => [],
  categoryItems: () => [],
  search: (query) => COMMANDS.filter((item) => matches(item, query)),
};

const DIRECTIVE = /:(\w+)\[([^\]]+)\](?:\{[^}]*\})?/g;

/** Draws `:type[label]{name=id}` directives in sent text as chips. */
function DirectiveText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(DIRECTIVE)) {
    const index = match.index;
    nodes.push(text.slice(last, index));
    nodes.push(
      <span
        key={index}
        className="bg-foreground/[0.07] rounded px-1 py-px font-medium"
      >
        {match[1] === "command" ? "/" : "@"}
        {match[2]}
      </span>,
    );
    last = index + match[0].length;
  }
  nodes.push(text.slice(last));
  return (
    <>
      {nodes.map((node, index) => (
        <Fragment key={index}>{node}</Fragment>
      ))}
    </>
  );
}

const triggersModel = streamingModel((asked) =>
  asked.includes(":person[")
    ? "I will loop them in when the draft is ready."
    : "Mention someone with @ or run a command with /.",
);

const popoverClass = cn(
  paper,
  "absolute inset-x-0 bottom-full z-20 mb-2 flex max-h-56 flex-col gap-0.5 overflow-y-auto rounded-xl p-1.5 shadow-lg",
);

const optionClass =
  "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-[13px] outline-none hover:bg-foreground/[0.05] data-[highlighted]:bg-foreground/[0.07]";

function TriggersComposer({
  onCommand,
}: {
  onCommand: (item: TriggerItem) => void;
}) {
  const aui = useAui();
  return (
    <ComposerPrimitive.TriggerPopoverRoot>
      <ComposerPrimitive.Root
        className={cn(field, "relative flex items-end gap-1 rounded-2xl p-2")}
      >
        <ComposerPrimitive.Input
          rows={1}
          aria-label="Message"
          placeholder="Type @ to mention or / for commands"
          className={inputClass}
        />
        <SendOrStop />

        <ComposerPrimitive.TriggerPopover
          char="@"
          adapter={mentionAdapter}
          aria-label="Mention"
          className={popoverClass}
        >
          <ComposerPrimitive.TriggerPopover.Directive />
          <ComposerPrimitive.TriggerPopoverCategories className="flex flex-col gap-0.5">
            {(categories) =>
              categories.map((category) => (
                <ComposerPrimitive.TriggerPopoverCategoryItem
                  key={category.id}
                  categoryId={category.id}
                  className={optionClass}
                >
                  {category.label}
                </ComposerPrimitive.TriggerPopoverCategoryItem>
              ))
            }
          </ComposerPrimitive.TriggerPopoverCategories>
          <ComposerPrimitive.TriggerPopoverBack
            className={cn(optionClass, "text-muted-foreground text-xs")}
          >
            <ChevronLeftIcon aria-hidden className="size-3.5" />
            Back
          </ComposerPrimitive.TriggerPopoverBack>
          <ComposerPrimitive.TriggerPopoverItems className="flex flex-col gap-0.5">
            {(items) =>
              items.map((item) => (
                <ComposerPrimitive.TriggerPopoverItem
                  key={item.id}
                  item={item}
                  className={optionClass}
                >
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.description && (
                    <span className="text-muted-foreground text-xs">
                      {item.description}
                    </span>
                  )}
                </ComposerPrimitive.TriggerPopoverItem>
              ))
            }
          </ComposerPrimitive.TriggerPopoverItems>
        </ComposerPrimitive.TriggerPopover>

        <ComposerPrimitive.TriggerPopover
          char="/"
          adapter={commandAdapter}
          aria-label="Commands"
          className={popoverClass}
        >
          <ComposerPrimitive.TriggerPopover.Action
            removeOnExecute
            onExecute={(item) => {
              if (item.id === "clear") aui.composer().setText("");
              onCommand(item);
            }}
          />
          <ComposerPrimitive.TriggerPopoverItems className="flex flex-col gap-0.5">
            {(items) =>
              items.map((item) => (
                <ComposerPrimitive.TriggerPopoverItem
                  key={item.id}
                  item={item}
                  className={optionClass}
                >
                  <span className={cn(mono, "text-[12px]")}>/{item.label}</span>
                  <span className="text-muted-foreground flex-1 truncate text-xs">
                    {item.description}
                  </span>
                </ComposerPrimitive.TriggerPopoverItem>
              ))
            }
          </ComposerPrimitive.TriggerPopoverItems>
        </ComposerPrimitive.TriggerPopover>
      </ComposerPrimitive.Root>
    </ComposerPrimitive.TriggerPopoverRoot>
  );
}

export function ComposerTriggersPrimitiveDemo() {
  const runtime = useLocalRuntime(triggersModel);
  const [ran, setRan] = useState<string | null>(null);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[360px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root className="flex justify-end">
                  <UserBubble>
                    <MessagePrimitive.Parts>
                      {({ part }) =>
                        part.type === "text" ? (
                          <span className="whitespace-pre-wrap">
                            <DirectiveText text={part.text} />
                          </span>
                        ) : null
                      }
                    </MessagePrimitive.Parts>
                  </UserBubble>
                </MessagePrimitive.Root>
              ) : (
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto flex flex-col gap-1.5 pt-2 pb-4">
            <p
              role="status"
              className="text-muted-foreground min-h-4 px-1 text-xs"
            >
              {ran ? (
                <>
                  Ran <span className={mono}>/{ran}</span>
                </>
              ) : (
                "Type @ to mention or / for commands."
              )}
            </p>
            <TriggersComposer onCommand={(item) => setRan(item.label)} />
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
