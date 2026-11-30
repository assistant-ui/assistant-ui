"use client";

import {
  ActionBarMorePrimitive,
  ActionBarPrimitive,
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useLocalRuntime,
  WebSpeechSynthesisAdapter,
  type ChatModelAdapter,
  type FeedbackAdapter,
  type SpeechSynthesisAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  CheckIcon,
  CopyIcon,
  FileDownIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RefreshCwIcon,
  SquareIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { useId, useState, type FocusEvent } from "react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const QUESTION = "How should I name a feature flag?";

const REPLIES = [
  "Name it for the behavior it gates, in the present tense: checkout-saves-cards, not new-checkout. Add an owner and a removal date when you create it, so the flag has a reason to leave.",
  "Describe what turns on, not the project that shipped it. search-ranks-by-recency survives a reorg; q3-search-revamp does not. Keep a short prefix for the team that owns it.",
  "Use a verb phrase that reads as a sentence when it is true, such as invoices-send-reminders. Avoid negatives like disable-x, because a double negative in a rollout rule is easy to misread.",
];

const INITIAL: ThreadMessageLike[] = [
  {
    id: "user-1",
    role: "user",
    content: QUESTION,
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: "assistant-1",
    role: "assistant",
    content: REPLIES[0] ?? "",
    createdAt: new Date("2026-03-02T09:00:04Z"),
  },
];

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

function createModel(): ChatModelAdapter {
  let runs = 0;
  return {
    async *run({ abortSignal }) {
      runs += 1;
      const reply = REPLIES[runs % REPLIES.length] ?? "";
      let text = "";
      for (const word of reply.split(/(?<= )/)) {
        await wait(30, abortSignal);
        if (abortSignal.aborted) return;
        text += word;
        yield { content: [{ type: "text", text }] };
      }
    },
  };
}

const speech: SpeechSynthesisAdapter = {
  speak(text) {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      return new WebSpeechSynthesisAdapter().speak(text);
    }
    return {
      status: { type: "ended", reason: "error" },
      cancel: () => {},
      subscribe: () => () => {},
    };
  },
};

const feedback: FeedbackAdapter = { submit: () => {} };

const iconButton = cn(
  ghostButton,
  "size-7 disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5",
);

const menuItem =
  "flex cursor-default items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] outline-none select-none data-[highlighted]:bg-foreground/[0.06] [&_svg]:size-3.5 [&_svg]:text-muted-foreground";

function UserMessage() {
  return (
    <MessagePrimitive.Root className="group flex flex-col items-end gap-1">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root
        aria-label="Message actions"
        className="flex items-center"
      >
        <ActionBarPrimitive.Edit aria-label="Edit" className={iconButton}>
          <PencilIcon aria-hidden />
        </ActionBarPrimitive.Edit>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function EditComposer() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <ComposerPrimitive.Root
        className={cn(field, "flex w-full flex-col gap-2 rounded-2xl p-2.5")}
      >
        <ComposerPrimitive.Input
          aria-label="Edit message"
          className="min-h-10 w-full resize-none bg-transparent px-1 text-[13.5px] leading-relaxed outline-none"
        />
        <div className="flex justify-end gap-1.5">
          <ComposerPrimitive.Cancel className="hover:bg-foreground/[0.06] rounded-full px-3 py-1.5 text-[13px] transition-colors motion-reduce:transition-none">
            Cancel
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send
            className={cn(
              inkButton,
              "rounded-full px-3 py-1.5 text-[13px] disabled:opacity-35",
            )}
          >
            Save
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage({ onExport }: { onExport: (md: string) => void }) {
  return (
    <MessagePrimitive.Root className="flex flex-col gap-1.5">
      <div className="text-[13.5px] leading-relaxed">
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root
        hideWhenRunning
        aria-label="Reply actions"
        className="-ms-1.5 flex items-center gap-0.5"
      >
        <ActionBarPrimitive.Copy
          aria-label="Copy"
          copiedDuration={1600}
          className={cn(iconButton, "group")}
        >
          <CopyIcon aria-hidden className="group-data-[copied]:hidden" />
          <CheckIcon aria-hidden className="hidden group-data-[copied]:block" />
        </ActionBarPrimitive.Copy>
        <ActionBarPrimitive.Reload
          aria-label="Regenerate"
          className={iconButton}
        >
          <RefreshCwIcon aria-hidden />
        </ActionBarPrimitive.Reload>
        <AuiIf condition={(s) => s.message.speech == null}>
          <ActionBarPrimitive.Speak
            aria-label="Read aloud"
            className={iconButton}
          >
            <Volume2Icon aria-hidden />
          </ActionBarPrimitive.Speak>
        </AuiIf>
        <AuiIf condition={(s) => s.message.speech != null}>
          <ActionBarPrimitive.StopSpeaking
            aria-label="Stop reading"
            className={cn(iconButton, "text-foreground")}
          >
            <SquareIcon aria-hidden className="fill-current" />
          </ActionBarPrimitive.StopSpeaking>
        </AuiIf>
        <ActionBarPrimitive.FeedbackPositive
          aria-label="Good reply"
          className={cn(iconButton, "data-[submitted]:text-foreground")}
        >
          <ThumbsUpIcon
            aria-hidden
            className="[[data-submitted]_&]:fill-current"
          />
        </ActionBarPrimitive.FeedbackPositive>
        <ActionBarPrimitive.FeedbackNegative
          aria-label="Bad reply"
          className={cn(iconButton, "data-[submitted]:text-foreground")}
        >
          <ThumbsDownIcon
            aria-hidden
            className="[[data-submitted]_&]:fill-current"
          />
        </ActionBarPrimitive.FeedbackNegative>
        <ActionBarMorePrimitive.Root>
          <ActionBarMorePrimitive.Trigger
            aria-label="More actions"
            className={cn(iconButton, "data-[state=open]:bg-foreground/[0.06]")}
          >
            <MoreHorizontalIcon aria-hidden />
          </ActionBarMorePrimitive.Trigger>
          <ActionBarMorePrimitive.Content
            side="bottom"
            align="start"
            className={cn(
              floating,
              "z-50 flex min-w-44 flex-col gap-0.5 rounded-2xl p-1.5 shadow-lg",
            )}
          >
            <ActionBarMorePrimitive.Item asChild className={menuItem}>
              <ActionBarPrimitive.ExportMarkdown onExport={onExport}>
                <FileDownIcon aria-hidden />
                Export as Markdown
              </ActionBarPrimitive.ExportMarkdown>
            </ActionBarMorePrimitive.Item>
            <ActionBarMorePrimitive.Separator className="bg-foreground/10 mx-1 my-1 h-px" />
            <ActionBarMorePrimitive.Item asChild className={menuItem}>
              <ActionBarPrimitive.Copy>
                <CopyIcon aria-hidden />
                Copy text
              </ActionBarPrimitive.Copy>
            </ActionBarMorePrimitive.Item>
          </ActionBarMorePrimitive.Content>
        </ActionBarMorePrimitive.Root>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function Exported({
  markdown,
  onClose,
}: {
  markdown: string;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Exported Markdown"
      className={cn(field, "flex flex-col gap-1.5 rounded-xl p-2.5")}
    >
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">Exported Markdown</span>
        <button
          type="button"
          aria-label="Close export"
          onClick={onClose}
          className={cn(ghostButton, "size-6 [&_svg]:size-3")}
        >
          <XIcon aria-hidden />
        </button>
      </div>
      <pre
        className={cn(
          mono,
          "max-h-24 overflow-y-auto text-[11.5px] leading-relaxed whitespace-pre-wrap",
        )}
      >
        {markdown}
      </pre>
    </section>
  );
}

export function ActionBarPrimitiveDemo() {
  const [model] = useState(createModel);
  const runtime = useLocalRuntime(model, {
    initialMessages: INITIAL,
    adapters: { speech, feedback },
  });
  const [exported, setExported] = useState<string | null>(null);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[420px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
          <ThreadPrimitive.Messages>
            {({ message }) => {
              if (message.composer.isEditing) return <EditComposer />;
              if (message.role === "user") return <UserMessage />;
              return <AssistantMessage onExport={setExported} />;
            }}
          </ThreadPrimitive.Messages>
        </ThreadPrimitive.Viewport>
        {exported !== null && (
          <div className="px-4 pb-4">
            <Exported markdown={exported} onClose={() => setExported(null)} />
          </div>
        )}
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

type Autohide = "never" | "not-last" | "always";

const MODES: { value: Autohide; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "not-last", label: "Not last" },
  { value: "always", label: "Always" },
];

const at = (minute: number) =>
  new Date(`2026-03-02T09:${String(minute).padStart(2, "0")}:00Z`);

const AUTOHIDE_INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Is 0 a valid port number?",
    createdAt: at(0),
  },
  {
    id: "a1",
    role: "assistant",
    content:
      "Port 0 asks the operating system for any free port. A server can bind to it, but a client cannot connect to it.",
    createdAt: at(1),
  },
  { id: "u2", role: "user", content: "And the highest one?", createdAt: at(2) },
  {
    id: "a2",
    role: "assistant",
    content:
      "65535. Ports are 16-bit numbers, and everything above 49151 is the dynamic range the OS hands out for outgoing connections.",
    createdAt: at(3),
  },
];

const autohideModel: ChatModelAdapter = {
  async run() {
    return {
      content: [
        {
          type: "text",
          text: "65535, the largest 16-bit number. The OS assigns ports above 49151 to outgoing connections.",
        },
      ],
    };
  },
};

const autohideIconButton = cn(
  ghostButton,
  "size-7 disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5",
);

/** Keyboard focus counts as hover, so an auto-hidden bar is reachable with Tab. */
function useFocusAsHover() {
  const aui = useAui();
  return {
    onFocus: () => aui.message().setIsHovering(true),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        aui.message().setIsHovering(false);
      }
    },
  };
}

function AutohideAssistantMessage({
  autohide,
  float,
}: {
  autohide: Autohide;
  float: boolean;
}) {
  const focus = useFocusAsHover();
  return (
    <MessagePrimitive.Root
      tabIndex={0}
      {...focus}
      className="focus-visible:ring-foreground/20 relative -mx-2 flex flex-col gap-1 rounded-xl px-2 pt-1 pb-9 outline-none focus-visible:ring-1"
    >
      <div className="text-[13.5px] leading-relaxed">
        <MessagePrimitive.Parts />
      </div>
      <ActionBarPrimitive.Root
        autohide={autohide}
        autohideFloat={float ? "always" : "never"}
        aria-label="Reply actions"
        className={cn(
          "absolute bottom-1 -ms-1.5 flex items-center gap-0.5",
          "data-[floating]:bg-background data-[floating]:dark:bg-popover data-[floating]:border-border/60 data-[floating]:rounded-full data-[floating]:border data-[floating]:p-0.5 data-[floating]:shadow-sm",
        )}
      >
        <ActionBarPrimitive.Copy
          aria-label="Copy"
          copiedDuration={1600}
          className={cn(autohideIconButton, "group")}
        >
          <CopyIcon aria-hidden className="group-data-[copied]:hidden" />
          <CheckIcon aria-hidden className="hidden group-data-[copied]:block" />
        </ActionBarPrimitive.Copy>
        <ActionBarPrimitive.Reload
          aria-label="Regenerate"
          className={autohideIconButton}
        >
          <RefreshCwIcon aria-hidden />
        </ActionBarPrimitive.Reload>
      </ActionBarPrimitive.Root>
    </MessagePrimitive.Root>
  );
}

function AutohideUserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end">
      <div
        className={cn(
          field,
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
        )}
      >
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  );
}

export function ActionBarAutohidePrimitiveDemo() {
  const runtime = useLocalRuntime(autohideModel, {
    initialMessages: AUTOHIDE_INITIAL,
  });
  const [autohide, setAutohide] = useState<Autohide>("not-last");
  const [float, setFloat] = useState(false);
  const name = useId();

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div
        className={cn(
          paper,
          "flex h-[420px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-3.5">
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Auto-hide</legend>
            <span aria-hidden className="text-muted-foreground text-xs">
              Auto-hide
            </span>
            <div className={cn(field, "flex rounded-full p-0.5")}>
              {MODES.map((mode) => (
                <label
                  key={mode.value}
                  className="has-[:checked]:bg-background has-[:checked]:dark:bg-foreground/10 has-[:focus-visible]:ring-foreground/20 cursor-pointer rounded-full px-2.5 py-1 text-xs has-[:checked]:shadow-sm has-[:focus-visible]:ring-1"
                >
                  <input
                    type="radio"
                    name={name}
                    value={mode.value}
                    checked={autohide === mode.value}
                    onChange={() => setAutohide(mode.value)}
                    className="sr-only"
                  />
                  {mode.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={float}
              onChange={(event) => setFloat(event.target.checked)}
              className="accent-foreground size-3.5"
            />
            Float on hover
          </label>
        </div>
        <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
          <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            <ThreadPrimitive.Messages>
              {({ message }) =>
                message.role === "user" ? (
                  <AutohideUserMessage />
                ) : (
                  <AutohideAssistantMessage autohide={autohide} float={float} />
                )
              }
            </ThreadPrimitive.Messages>
          </ThreadPrimitive.Viewport>
        </ThreadPrimitive.Root>
        <p className="text-muted-foreground px-4 pb-3.5 text-xs">
          Hover or focus a reply to show its hidden actions.
        </p>
      </div>
    </AssistantRuntimeProvider>
  );
}
