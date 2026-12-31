"use client";

import type {
  ConversationNode,
  MessageNode,
  ToolCallNode,
  ToolResultNode,
} from "@assistant-ui/chat-tree";
import { ChatTreeRenderer, type TreeChat } from "@assistant-ui/chat-tree/react";
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  HandIcon,
  LoaderIcon,
  SparklesIcon,
  UnplugIcon,
  XCircleIcon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
  type ReactNode,
} from "react";
import { useTreeNode, type TreeComponents } from "react-unist-statepatch";
import { hastComponents } from "react-unist-statepatch/hast";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";

/** Drops an unsafe URL, and opens another page in a new tab. */
const SafeLink = hastComponents["a"]!;

type Props<N = unknown> = { node: N; children?: ReactNode } & Record<
  string,
  unknown
>;

/** A hast node, as far as these components read one. */
interface Hast {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Hast[];
}

const textOf = (node: Hast): string =>
  node.value ?? node.children?.map(textOf).join("") ?? "";

function Message({ node, children }: Props<MessageNode>) {
  if (node.role === "user")
    return (
      <div
        data-slot="chat-tree-user-message"
        className="fade-in slide-in-from-bottom-1 animate-in grid grid-cols-[minmax(72px,1fr)_auto] px-2 duration-150 motion-reduce:animate-none"
      >
        <div className="bg-muted text-foreground col-start-2 min-w-0 rounded-(--composer-radius) px-4 py-2 wrap-break-word whitespace-pre-wrap">
          {children}
        </div>
      </div>
    );
  return (
    <div
      data-slot="chat-tree-assistant-message"
      className="text-foreground flex flex-col gap-3 px-2 leading-relaxed wrap-break-word"
    >
      {children}
    </div>
  );
}

function Prose({ children }: Props) {
  return (
    <div
      data-slot="chat-tree-prose"
      className="[&_:not(pre)>code]:bg-muted min-w-0 [&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em]"
    >
      {children}
    </div>
  );
}

function Reasoning({ children }: Props) {
  return (
    <details
      open
      data-slot="chat-tree-reasoning"
      className="group/reasoning text-muted-foreground text-sm"
    >
      <summary className="hover:text-foreground flex w-fit list-none items-center gap-1.5 py-1 transition-colors [&::-webkit-details-marker]:hidden">
        <SparklesIcon aria-hidden className="size-3.5" />
        Reasoning
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 transition-transform group-open/reasoning:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="border-border mt-1 border-s-2 ps-3">{children}</div>
    </details>
  );
}

const STATUS: Record<
  ToolCallNode["status"],
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  streaming: { label: "Preparing", icon: LoaderIcon },
  running: { label: "Running", icon: LoaderIcon },
  "approval-requested": { label: "Waiting for approval:", icon: HandIcon },
  "connection-lost": { label: "Connection lost:", icon: UnplugIcon },
  done: { label: "Used tool", icon: CheckIcon },
  failed: { label: "Failed", icon: XCircleIcon },
};

const json = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2);

/** A tool call with no UI of its own: what it was asked, and what came back. */
export function ToolCallCard({ node, children }: Props<ToolCallNode>) {
  const { label, icon: Icon } = STATUS[node.status];
  const busy = node.status === "streaming" || node.status === "running";
  return (
    <details
      data-slot="chat-tree-tool-call"
      data-status={node.status}
      className="group/tool border-border/60 bg-background w-full rounded-lg border text-sm"
    >
      <summary className="text-muted-foreground hover:text-foreground flex list-none items-center gap-2 px-3 py-2 transition-colors [&::-webkit-details-marker]:hidden">
        <Icon
          aria-hidden
          className={cn(
            "size-4 shrink-0",
            busy && "animate-spin motion-reduce:animate-none",
            node.status === "failed" && "text-destructive",
          )}
        />
        <span className="min-w-0 truncate">
          {label} <b className="text-foreground font-medium">{node.name}</b>
        </span>
        <ChevronRightIcon
          aria-hidden
          className="ms-auto size-4 shrink-0 transition-transform group-open/tool:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="border-border/60 flex flex-col gap-2 border-t px-3 py-2.5">
        <pre className="bg-muted/50 text-foreground/90 rounded-md p-2.5 text-xs break-words whitespace-pre-wrap">
          {json(node.args)}
        </pre>
        {children}
      </div>
    </details>
  );
}

function ToolResult({ node }: Props<ToolResultNode>) {
  if (node.error !== undefined)
    return (
      <p className="text-destructive text-xs whitespace-pre-line">
        {node.error}
      </p>
    );
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium">Result</p>
      <pre className="bg-muted/50 text-foreground/90 mt-1 rounded-md p-2.5 text-xs break-words whitespace-pre-wrap">
        {json(node.value)}
      </pre>
    </div>
  );
}

function CodeBlock({ node, children }: Props<Hast>) {
  const code = node.children?.find((child) => child.tagName === "code");
  const className = code?.properties?.["className"];
  const language = Array.isArray(className)
    ? String(
        className.find((c) => String(c).startsWith("language-")) ?? "",
      ).slice("language-".length)
    : "";
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  return (
    <div data-slot="chat-tree-code-block" className="my-3 first:mt-0 last:mb-0">
      <div className="border-border/50 bg-muted/50 flex items-center justify-between rounded-t-xl border border-b-0 px-3.5 py-1.5 text-xs">
        <span className="text-muted-foreground font-medium lowercase">
          {language || "text"}
        </span>
        <button
          type="button"
          aria-label={isCopied ? "Copied" : "Copy"}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm p-1 outline-none focus-visible:ring-2"
          onClick={() => copyToClipboard(textOf(node))}
        >
          {isCopied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </button>
      </div>
      <pre
        tabIndex={0}
        className="border-border/50 bg-muted/30 overflow-x-auto rounded-t-none rounded-b-xl border border-t-0 p-3.5 text-[13px] leading-relaxed"
      >
        {children}
      </pre>
    </div>
  );
}

const tag =
  <T extends keyof React.JSX.IntrinsicElements>(Tag: T, base: string) =>
  ({ node: _, className, ...props }: Props) => {
    const Component = Tag as unknown as ComponentType<Record<string, unknown>>;
    return <Component className={cn(base, className as string)} {...props} />;
  };

/** assistant-ui's markdown styles, for the hast inside prose and reasoning. */
const HAST: TreeComponents = {
  h1: tag(
    "h1",
    "mt-5 mb-2 scroll-m-20 text-xl font-semibold first:mt-0 last:mb-0",
  ),
  h2: tag(
    "h2",
    "mt-5 mb-2 scroll-m-20 text-lg font-semibold first:mt-0 last:mb-0",
  ),
  h3: tag(
    "h3",
    "mt-4 mb-1.5 scroll-m-20 text-base font-semibold first:mt-0 last:mb-0",
  ),
  h4: tag(
    "h4",
    "mt-3.5 mb-1 scroll-m-20 text-base font-medium first:mt-0 last:mb-0",
  ),
  h5: tag("h5", "mt-3 mb-1 text-sm font-semibold first:mt-0 last:mb-0"),
  h6: tag("h6", "mt-3 mb-1 text-sm font-medium first:mt-0 last:mb-0"),
  p: tag("p", "my-3 leading-relaxed first:mt-0 last:mb-0"),
  a: ({ className, ...props }: Props) => (
    <SafeLink
      {...props}
      className={cn(
        "text-primary hover:text-primary/80 underline underline-offset-2",
        className as string,
      )}
    />
  ),
  blockquote: tag(
    "blockquote",
    "border-muted-foreground/30 text-muted-foreground my-3 border-s-2 ps-4",
  ),
  ul: tag("ul", "marker:text-muted-foreground my-3 ms-5 list-disc [&>li]:mt-1"),
  ol: tag(
    "ol",
    "marker:text-muted-foreground my-3 ms-5 list-decimal [&>li]:mt-1",
  ),
  li: tag("li", "leading-relaxed"),
  hr: tag("hr", "border-muted-foreground/20 my-3"),
  strong: tag("strong", "font-semibold"),
  table: ({ node: _, className, ...props }: Props) => (
    <div className="my-3 overflow-x-auto">
      <table
        className={cn(
          "w-full border-separate border-spacing-0",
          className as string,
        )}
        {...props}
      />
    </div>
  ),
  th: tag(
    "th",
    "bg-muted px-3 py-1.5 text-start font-medium first:rounded-ss-lg last:rounded-se-lg [&[align=center]]:text-center [&[align=right]]:text-right",
  ),
  td: tag(
    "td",
    "border-muted-foreground/20 border-s border-b px-3 py-1.5 text-start last:border-e [&[align=center]]:text-center [&[align=right]]:text-right",
  ),
  tr: tag(
    "tr",
    "m-0 border-b p-0 first:border-t [&:last-child>td:first-child]:rounded-es-lg [&:last-child>td:last-child]:rounded-ee-lg",
  ),
  pre: CodeBlock,
};

/** `pre` reads its language and text from its code; `tool-call` UIs read their result. */
const DEEP = ["code", "pre", "tool-call"];

function useStickToBottom() {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const v = viewport.current;
    const c = content.current;
    if (!v || !c) return;
    let pinned = true;
    const onScroll = () => {
      pinned = v.scrollHeight - v.scrollTop - v.clientHeight < 48;
    };
    const observer = new ResizeObserver(() => {
      if (pinned) v.scrollTop = v.scrollHeight;
    });
    v.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(c);
    return () => {
      v.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);
  return { viewport, content };
}

function Composer({ chat }: { chat: TreeChat }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const busy = sending || chat.status === "running";
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setText("");
    setSending(true);
    chat
      .send(value)
      // A message with no answer goes back to the composer; sending it again is up to the user.
      .catch(() => setText((typed) => typed || value))
      .finally(() => setSending(false));
  };
  return (
    <form
      onSubmit={submit}
      className="border-foreground/10 focus-within:border-foreground/25 flex w-full flex-col gap-2 rounded-(--composer-radius) border bg-(--composer-bg) p-(--composer-padding) transition-[border-color]"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        rows={1}
        placeholder="Send a message..."
        aria-label="Message input"
        className="caret-primary placeholder:text-muted-foreground/60 [field-sizing:content] max-h-48 min-h-10 w-full resize-none bg-transparent px-2.5 py-1 text-base leading-6 outline-none"
      />
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy || !text.trim()}
          aria-label="Send message"
          className="bg-primary text-primary-foreground focus-visible:ring-ring/50 flex size-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 disabled:opacity-50"
        >
          {busy ? (
            <LoaderIcon className="size-4 animate-spin motion-reduce:animate-none" />
          ) : (
            <ArrowUpIcon className="size-4" />
          )}
        </button>
      </div>
    </form>
  );
}

export interface ChatTreeThreadProps {
  chat: TreeChat;
  /** UIs for tool calls by tool name; any other call is drawn as a card. */
  tools?: Record<string, ComponentType<{ node: ToolCallNode }>>;
  /** Components that replace or add to the defaults, by tag name or node type. */
  components?: TreeComponents;
  welcome?: ReactNode;
}

/**
 * A chat drawn straight from the server's tree: messages, prose as hast in
 * assistant-ui's markdown styles, reasoning, and tool-call cards. Each frame
 * redraws only the nodes it changed.
 */
export function ChatTreeThread({
  chat,
  tools,
  components: overrides,
  welcome = "How can I help you today?",
}: ChatTreeThreadProps) {
  const conversation = useTreeNode<ConversationNode>(chat.tree);
  const { viewport, content } = useStickToBottom();
  /** A new key per conversation, so one's draft is never sent to another. */
  const [composer, setComposer] = useState({ tree: chat.tree, key: 0 });
  if (composer.tree !== chat.tree)
    setComposer({ tree: chat.tree, key: composer.key + 1 });
  const components = useMemo<TreeComponents>(
    () => ({
      conversation: ({ children }: Props) => (
        <div className="flex flex-col gap-y-6">{children}</div>
      ),
      message: Message,
      prose: Prose,
      reasoning: Reasoning,
      "tool-call": (props: Props<ToolCallNode>) => {
        const { name } = props.node;
        const Tool =
          tools && Object.hasOwn(tools, name) ? tools[name] : undefined;
        return Tool ? <Tool node={props.node} /> : <ToolCallCard {...props} />;
      },
      "tool-result": ToolResult,
      ...HAST,
      ...overrides,
    }),
    [tools, overrides],
  );
  const messages = conversation?.children ?? [];
  const waiting =
    chat.status === "running" && messages.at(-1)?.role !== "assistant";
  return (
    <div
      className="aui-root bg-background @container flex h-full flex-col [color-scheme:light] dark:[color-scheme:dark]"
      style={{
        ["--thread-max-width" as string]: "44rem",
        ["--composer-bg" as string]:
          "color-mix(in oklab, var(--color-muted) 30%, transparent)",
        ["--composer-radius" as string]: "1rem",
        ["--composer-padding" as string]: "8px",
      }}
    >
      <div
        ref={viewport}
        className="relative flex flex-1 flex-col overflow-y-auto"
      >
        <div
          ref={content}
          className={cn(
            "mx-auto flex w-full max-w-(--thread-max-width) flex-1 flex-col px-4 pt-4",
            messages.length === 0 && "justify-center",
          )}
        >
          {messages.length === 0 ? (
            <p className="mb-6 px-2 text-2xl font-medium tracking-tight">
              {welcome}
            </p>
          ) : (
            <div className="mb-6">
              <ChatTreeRenderer
                tree={chat.tree}
                components={components}
                deep={DEEP}
              />
            </div>
          )}
          {waiting && (
            <p
              role="status"
              className="text-muted-foreground mb-6 px-2 text-sm"
            >
              <span className="animate-pulse motion-reduce:animate-none">
                Thinking…
              </span>
            </p>
          )}
          {chat.status === "error" && (
            <p
              role="alert"
              className="border-destructive bg-destructive/10 text-destructive dark:bg-destructive/5 mb-6 rounded-md border p-3 text-sm dark:text-red-200"
            >
              {conversation?.error ?? "Something went wrong."}
            </p>
          )}
          <div className="bg-background sticky bottom-0 mt-auto pb-4 md:pb-6">
            <Composer key={composer.key} chat={chat} />
          </div>
        </div>
      </div>
    </div>
  );
}
