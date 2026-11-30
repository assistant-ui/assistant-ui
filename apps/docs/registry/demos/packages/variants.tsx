"use client";

import {
  Component,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUpIcon,
  CopyIcon,
  PaperclipIcon,
  ThumbsUpIcon,
} from "lucide-react";
import {
  configureVariants,
  formatVariantsPrompt,
  type VariantsConfig,
  type VariantsSelection,
  Variant,
  Variants,
} from "@assistant-ui/variants";
import { cn } from "@/lib/utils";
import {
  field,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";

// Overview

function useComposer() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string | undefined>(undefined);
  const empty = text.trim() === "";
  const send = () => {
    if (empty) return;
    setSent(text.trim());
    setText("");
  };
  return {
    text,
    sent,
    empty,
    onChange: (value: string) => setText(value),
    onSubmit: (event: FormEvent) => {
      event.preventDefault();
      send();
    },
    onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key !== "Enter" || event.shiftKey) return;
      if (event.nativeEvent.isComposing) return;
      event.preventDefault();
      send();
    },
  };
}

function Sent({ text }: { text: string | undefined }) {
  return (
    <p role="status" className="text-muted-foreground min-h-4 text-xs">
      {text ? `Sent: ${text}` : ""}
    </p>
  );
}

function AttachButton() {
  return (
    <button
      type="button"
      aria-label="Add attachment"
      className={cn(ghostButton, "size-8 shrink-0")}
    >
      <PaperclipIcon className="size-4" />
    </button>
  );
}

function SendIcon({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      aria-label="Send message"
      disabled={disabled}
      className={cn(
        inkButton,
        "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
      )}
    >
      <ArrowUpIcon className="size-4" />
    </button>
  );
}

function SendLabel({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className={cn(
        inkButton,
        "h-8 shrink-0 rounded-md px-3 text-sm font-medium disabled:opacity-30",
      )}
    >
      Send
    </button>
  );
}

const textareaClass =
  "placeholder:text-muted-foreground w-full resize-none bg-transparent text-sm leading-relaxed outline-hidden";

function StackedComposer() {
  const composer = useComposer();
  return (
    <div className="flex w-full flex-col gap-2">
      <form
        onSubmit={composer.onSubmit}
        className={cn(
          field,
          "focus-within:ring-foreground/15 flex flex-col gap-1 rounded-[16px] p-2 focus-within:ring-1",
        )}
      >
        <textarea
          aria-label="Message"
          rows={2}
          value={composer.text}
          placeholder="Ask about your workspace"
          onChange={(event) => composer.onChange(event.target.value)}
          onKeyDown={composer.onKeyDown}
          className={cn(textareaClass, "px-2 pt-1")}
        />
        <div className="flex items-center justify-between">
          <AttachButton />
          <Variants
            id="library-composer-send"
            label="Send button"
            allowInProduction
          >
            <Variant id="icon" label="Icon">
              <SendIcon disabled={composer.empty} />
            </Variant>
            <Variant id="label" label="Label">
              <SendLabel disabled={composer.empty} />
            </Variant>
          </Variants>
        </div>
      </form>
      <Sent text={composer.sent} />
    </div>
  );
}

function InlineComposer() {
  const composer = useComposer();
  return (
    <div className="flex w-full flex-col gap-2">
      <form
        onSubmit={composer.onSubmit}
        className={cn(
          field,
          "focus-within:ring-foreground/15 flex items-end gap-1 rounded-[16px] p-1.5 focus-within:ring-1",
        )}
      >
        <AttachButton />
        <textarea
          aria-label="Message"
          rows={1}
          value={composer.text}
          placeholder="Ask about your workspace"
          onChange={(event) => composer.onChange(event.target.value)}
          onKeyDown={composer.onKeyDown}
          className={cn(textareaClass, "py-1.5")}
        />
        <SendIcon disabled={composer.empty} />
      </form>
      <Sent text={composer.sent} />
    </div>
  );
}

function OutlinedComposer() {
  const composer = useComposer();
  return (
    <div className="flex w-full flex-col gap-2">
      <form
        onSubmit={composer.onSubmit}
        className={cn(
          paper,
          "focus-within:border-foreground/25 flex flex-col rounded-[16px] transition-colors motion-reduce:transition-none",
        )}
      >
        <textarea
          aria-label="Message"
          rows={3}
          value={composer.text}
          placeholder="Ask about your workspace"
          onChange={(event) => composer.onChange(event.target.value)}
          onKeyDown={composer.onKeyDown}
          className={cn(textareaClass, "px-3.5 pt-3")}
        />
        <div className="flex items-center justify-between gap-3 px-2 pb-2">
          <AttachButton />
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground hidden text-xs sm:inline">
              Enter to send, Shift+Enter for a new line
            </span>
            <SendLabel disabled={composer.empty} />
          </div>
        </div>
      </form>
      <Sent text={composer.sent} />
    </div>
  );
}

export function VariantsDemo() {
  return (
    <div className="flex w-full max-w-md flex-col">
      <Variants
        id="library-composer"
        label="Composer"
        default="stacked"
        allowInProduction
      >
        <Variant id="stacked" label="Stacked toolbar">
          <StackedComposer />
        </Variant>
        <Variant id="inline" label="Single line">
          <InlineComposer />
        </Variant>
        <Variant id="outlined" label="Outlined with hint">
          <OutlinedComposer />
        </Variant>
      </Variants>
    </div>
  );
}

// Props

const NOTES = [
  {
    prop: 'default="short"',
    text: "Heading starts on its second variant.",
  },
  {
    prop: "outline={false}",
    text: "Price shows its outline only on hover.",
  },
  {
    prop: "persist={false}",
    text: "Button forgets its choice when the page reloads.",
  },
] as const;

export function VariantsPropsDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-5">
      <div className={cn(paper, "flex flex-col gap-3 rounded-xl p-4")}>
        <Variants
          id="props-heading"
          label="Heading"
          default="short"
          allowInProduction
        >
          <Variant id="long" label="Long">
            <h3 className="text-base font-medium">
              Team plan for growing support desks
            </h3>
          </Variant>
          <Variant id="short" label="Short">
            <h3 className="text-base font-medium">Team</h3>
          </Variant>
          <Variant id="question" label="Question">
            <h3 className="text-base font-medium">
              Answering for more than one person?
            </h3>
          </Variant>
        </Variants>

        <Variants
          id="props-price"
          label="Price"
          outline={false}
          allowInProduction
        >
          <Variant id="monthly" label="Monthly">
            <p className="text-2xl font-medium tabular-nums">
              $24
              <span className="text-muted-foreground text-sm font-normal">
                {" "}
                per seat a month
              </span>
            </p>
          </Variant>
          <Variant id="yearly" label="Yearly">
            <p className="text-2xl font-medium tabular-nums">
              $240
              <span className="text-muted-foreground text-sm font-normal">
                {" "}
                per seat a year
              </span>
            </p>
          </Variant>
        </Variants>

        <Variants
          id="props-button"
          label="Button"
          persist={false}
          allowInProduction
        >
          <Variant id="solid" label="Solid">
            <button
              type="button"
              className={cn(
                inkButton,
                "h-9 w-fit rounded-md px-4 text-sm font-medium",
              )}
            >
              Start a trial
            </button>
          </Variant>
          <Variant id="link" label="Link">
            <a
              href="#plans"
              className="text-sm font-medium underline underline-offset-4"
            >
              Compare plans
            </a>
          </Variant>
        </Variants>
      </div>

      <ul className="flex flex-col gap-1.5 text-xs">
        {NOTES.map((note) => (
          <li key={note.prop} className="flex flex-wrap gap-x-2">
            <span className="text-foreground/80 font-mono">{note.prop}</span>
            <span className="text-muted-foreground">{note.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Nesting

const REPLY =
  "Your export finished. 1,284 conversations are in the archive, and the link stays valid for seven days.";

function IconActions() {
  return (
    <div className="flex gap-1">
      <button
        type="button"
        aria-label="Copy message"
        className={cn(ghostButton, "size-7")}
      >
        <CopyIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label="Good response"
        className={cn(ghostButton, "size-7")}
      >
        <ThumbsUpIcon className="size-3.5" />
      </button>
    </div>
  );
}

function LabelActions({ copy }: { copy: string }) {
  return (
    <div className="flex gap-3 text-xs">
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground"
      >
        {copy}
      </button>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground"
      >
        Good response
      </button>
    </div>
  );
}

export function VariantsNestingDemo() {
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <Variants id="nesting-layout" label="Message" allowInProduction>
        <Variant id="bubble" label="Bubble">
          <div className="flex flex-col gap-2">
            <Variants id="nesting-corner" label="Corner" allowInProduction>
              <Variant id="round" label="Round">
                <p
                  className={cn(
                    field,
                    "rounded-[16px] px-3.5 py-2.5 text-sm leading-relaxed",
                  )}
                >
                  {REPLY}
                </p>
              </Variant>
              <Variant id="tail" label="Tail">
                <p
                  className={cn(
                    field,
                    "rounded-[16px] rounded-bl-[4px] px-3.5 py-2.5 text-sm leading-relaxed",
                  )}
                >
                  {REPLY}
                </p>
              </Variant>
            </Variants>
          </div>
        </Variant>
        <Variant id="plain" label="Plain">
          <div className="flex flex-col gap-2">
            <p className="text-sm leading-relaxed">{REPLY}</p>
            <Variants id="nesting-actions" label="Actions" allowInProduction>
              <Variant id="icons" label="Icons">
                <IconActions />
              </Variant>
              <Variant id="labels" label="Labels">
                <Variants
                  id="nesting-wording"
                  label="Copy wording"
                  allowInProduction
                >
                  <Variant id="short" label="Short">
                    <LabelActions copy="Copy" />
                  </Variant>
                  <Variant id="long" label="Long">
                    <LabelActions copy="Copy message" />
                  </Variant>
                </Variants>
              </Variant>
            </Variants>
          </div>
        </Variant>
      </Variants>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Pick Plain, then Labels, to reach three levels. A nested group sits
        under its parent in the sidebar and keeps its choice when you switch
        away and back.
      </p>
    </div>
  );
}

// URL and canvas

const LINKS = [
  { href: "?variant=url-title:question", label: "Select Question" },
  {
    href: "?variant=url-title:plain,url-meta:count",
    label: "Select two groups",
  },
  { href: "?variants=canvas", label: "Open the canvas" },
  { href: "?variants=noui", label: "Hide the sidebar" },
  { href: "?variants=clean", label: "Clean screenshot" },
  { href: "?", label: "Clear the URL" },
] as const;

type Hook = { group: string; variant: string; label: string };

function useHooks(root: RefObject<HTMLElement | null>) {
  const [state, setState] = useState<{ hooks: Hook[]; search: string }>({
    hooks: [],
    search: "",
  });
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const hooks = [...node.querySelectorAll("[data-variant-group]")].map(
          (element) => ({
            group: element.getAttribute("data-variant-group") ?? "",
            variant: element.getAttribute("data-variant") ?? "",
            label: element.getAttribute("data-variant-label") ?? "",
          }),
        );
        setState({ hooks, search: decodeURIComponent(location.search) });
      });
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-variant"],
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [root]);
  return state;
}

export function VariantsUrlDemo() {
  const stage = useRef<HTMLDivElement>(null);
  const { hooks, search } = useHooks(stage);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div ref={stage} className="flex flex-col gap-1">
        <Variants id="url-title" label="Title" allowInProduction>
          <Variant id="plain" label="Plain">
            <h3 className="text-base font-medium">Release notes</h3>
          </Variant>
          <Variant id="question" label="Question">
            <h3 className="text-base font-medium">What changed this week?</h3>
          </Variant>
        </Variants>
        <Variants id="url-meta" label="Meta" allowInProduction>
          <Variant id="date" label="Date">
            <p className="text-muted-foreground text-sm">Updated 3 days ago</p>
          </Variant>
          <Variant id="count" label="Count">
            <p className="text-muted-foreground text-sm">
              12 changes in 4 packages
            </p>
          </Variant>
        </Variants>
      </div>

      <nav aria-label="Variant URLs" className="flex flex-wrap gap-1.5">
        {LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            className={cn(
              field,
              "hover:bg-foreground/[0.08] focus-visible:ring-foreground/20 rounded-md px-2.5 py-1 text-xs outline-hidden focus-visible:ring-1",
            )}
          >
            {link.label}
          </a>
        ))}
      </nav>

      <dl
        className={cn(
          field,
          "rounded-document grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-3 text-xs",
        )}
      >
        <dt className="text-muted-foreground">URL</dt>
        <dd className={cn(mono, "min-w-0 truncate")}>{search || "(none)"}</dd>
        {hooks.map((hook) => (
          <div key={hook.group} className="contents">
            <dt className="text-muted-foreground">DOM hook</dt>
            <dd className={cn(mono, "min-w-0 truncate")}>
              data-variant-group=&quot;{hook.group}&quot; data-variant=&quot;
              {hook.variant}&quot; data-variant-label=&quot;{hook.label}&quot;
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Agent hand-off

const GROUPS = [
  {
    id: "handoff-tone",
    label: "Tone",
    variants: [
      { id: "plain", label: "Plain" },
      { id: "warm", label: "Warm" },
    ],
  },
  {
    id: "handoff-length",
    label: "Length",
    variants: [
      { id: "one-line", label: "One line" },
      { id: "detail", label: "With detail" },
    ],
  },
] as const;

const SHORTCUTS = [
  { id: "alt-v", label: "Alt+V", value: { code: "KeyV", alt: true } },
  { id: "ctrl-k", label: "Ctrl+K", value: { code: "KeyK", ctrl: true } },
  { id: "off", label: "Off", value: false },
] as const;

const PROMPTS = [
  { id: "default", label: "Default" },
  { id: "url", label: "With page URL" },
] as const;

type ShortcutId = (typeof SHORTCUTS)[number]["id"];
type PromptId = (typeof PROMPTS)[number]["id"];

const withUrl = (selection: VariantsSelection) =>
  `${formatVariantsPrompt(selection)} # ${selection.url}`;

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent) => {
    const current = options.findIndex((option) => option.id === value);
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (current + step + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.id);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="text-foreground/80 text-xs">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className={cn(field, "flex rounded-md p-0.5")}
      >
        {options.map((option, index) => {
          const checked = option.id === value;
          return (
            <button
              key={option.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(option.id)}
              className={cn(
                "focus-visible:ring-foreground/20 h-6 min-w-0 flex-1 truncate rounded-[6px] px-2 text-xs outline-hidden focus-visible:ring-1",
                checked
                  ? "bg-background text-foreground dark:bg-foreground/[0.1]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function useChoices(root: RefObject<HTMLElement | null>) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next: Record<string, string> = {};
        for (const element of node.querySelectorAll("[data-variant-group]")) {
          const group = element.getAttribute("data-variant-group");
          const variant = element.getAttribute("data-variant");
          if (group && variant) next[group] = variant;
        }
        setChoices(next);
      });
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-variant"],
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [root]);
  return choices;
}

export function VariantsHandoffDemo() {
  const [shortcut, setShortcut] = useState<ShortcutId>("alt-v");
  const [prompt, setPrompt] = useState<PromptId>("default");
  const [note, setNote] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const choices = useChoices(stage);
  const noteId = useId();

  useEffect(() => {
    const config: VariantsConfig = {
      shortcut:
        SHORTCUTS.find((option) => option.id === shortcut)?.value ?? false,
      ...(prompt === "url" ? { prompt: withUrl } : {}),
    };
    configureVariants(config);
    return () => configureVariants({});
  }, [shortcut, prompt]);

  const selection: VariantsSelection = {
    scope: "page",
    pathname: typeof location === "undefined" ? "/" : location.pathname,
    url: typeof location === "undefined" ? "/" : location.href,
    groups: GROUPS.map((group) => {
      const keptId = choices[group.id] ?? group.variants[0].id;
      const kept =
        group.variants.find((variant) => variant.id === keptId) ??
        group.variants[0];
      return {
        id: group.id,
        label: group.label,
        kept: { id: kept.id, label: kept.label },
        removed: group.variants
          .filter((variant) => variant.id !== kept.id)
          .map((variant) => ({ id: variant.id, label: variant.label })),
        parent: undefined,
      };
    }),
    notes:
      note.trim() === ""
        ? []
        : [
            {
              group: "handoff-tone",
              variant: choices["handoff-tone"] ?? "plain",
              note: note.trim(),
              hint: undefined,
            },
          ],
  };
  const command =
    prompt === "url" ? withUrl(selection) : formatVariantsPrompt(selection);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div ref={stage} className="flex flex-col gap-1">
        <Variants id="handoff-tone" label="Tone" allowInProduction>
          <Variant id="plain" label="Plain">
            <h3 className="text-base font-medium">Your invoice is ready</h3>
          </Variant>
          <Variant id="warm" label="Warm">
            <h3 className="text-base font-medium">
              Thanks, your invoice is ready
            </h3>
          </Variant>
        </Variants>
        <Variants id="handoff-length" label="Length" allowInProduction>
          <Variant id="one-line" label="One line">
            <p className="text-muted-foreground text-sm">Due on March 3.</p>
          </Variant>
          <Variant id="detail" label="With detail">
            <p className="text-muted-foreground text-sm">
              Due on March 3. Card payments clear the same day; bank transfers
              take two.
            </p>
          </Variant>
        </Variants>
      </div>

      <div className={cn(field, "rounded-document flex flex-col gap-3 p-3")}>
        <div className="grid grid-cols-2 gap-3">
          <Segmented
            label="Sidebar shortcut"
            options={SHORTCUTS}
            value={shortcut}
            onChange={setShortcut}
          />
          <Segmented
            label="Copied prompt"
            options={PROMPTS}
            value={prompt}
            onChange={setPrompt}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="text-foreground/80 text-xs">
            Preview a note on Tone
          </label>
          <input
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Shorter heading"
            className="bg-background focus-visible:ring-foreground/20 border-border/60 h-8 rounded-md border px-2.5 text-sm outline-hidden focus-visible:ring-1"
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs">
            <span className="font-mono">formatVariantsPrompt</span> for this
            page. Real notes come from the sidebar&apos;s note button or
            Alt-click on a variant.
          </span>
          <pre className="overflow-x-auto">
            <code className={cn(mono, "text-foreground/90")}>{command}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

// Setup and guard

const SETUPS = [
  {
    id: "vite",
    label: "Vite",
    file: "vite.config.ts",
    code: `import { variants } from "@assistant-ui/variants/vite";

export default defineConfig({ plugins: [variants()] });`,
  },
  {
    id: "next",
    label: "Next.js",
    file: "app/%5F_variants/[...path]/route.ts",
    code: `export { GET, POST, DELETE } from "@assistant-ui/variants/next";`,
  },
] as const;

type SetupId = (typeof SETUPS)[number]["id"];

type Probe = "checking" | "mounted" | "absent";

const noop = () => () => {};

function useMounted() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

class GuardBoundary extends Component<
  { children: ReactNode },
  { error: Error | undefined }
> {
  override state: { error: Error | undefined } = { error: undefined };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override render() {
    if (this.state.error)
      return (
        <p
          role="alert"
          className={cn(mono, "text-destructive leading-relaxed")}
        >
          {this.state.error.message}
        </p>
      );
    return this.props.children;
  }
}

function useEndpointProbe() {
  const [probe, setProbe] = useState<Probe>("checking");
  useEffect(() => {
    let cancelled = false;
    fetch("/__variants/ping", { headers: { "x-variants": "1" } })
      .then((response) => {
        if (!cancelled) setProbe(response.ok ? "mounted" : "absent");
      })
      .catch(() => {
        if (!cancelled) setProbe("absent");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return probe;
}

function SetupPicker({
  value,
  onChange,
}: {
  value: SetupId;
  onChange: (value: SetupId) => void;
}) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    const next = SETUPS.findIndex((setup) => setup.id !== value);
    const setup = SETUPS[next];
    if (!setup) return;
    onChange(setup.id);
    refs.current[next]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      onKeyDown={onKeyDown}
      className="flex items-center gap-2"
    >
      <span id={labelId} className="text-foreground/80 text-xs">
        Note endpoints
      </span>
      <div className={cn(field, "flex rounded-md p-0.5")}>
        {SETUPS.map((setup, index) => {
          const checked = setup.id === value;
          return (
            <button
              key={setup.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(setup.id)}
              className={cn(
                "focus-visible:ring-foreground/20 h-6 rounded-[6px] px-2.5 text-xs outline-hidden focus-visible:ring-1",
                checked
                  ? "bg-background text-foreground dark:bg-foreground/[0.1]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {setup.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VariantsSetupDemo() {
  const mounted = useMounted();
  const probe = useEndpointProbe();
  const [setupId, setSetupId] = useState<SetupId>("vite");
  const setup = SETUPS.find((entry) => entry.id === setupId) ?? SETUPS[0];
  const production = process.env.NODE_ENV === "production";

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Production guard</h3>
        <p className="text-muted-foreground text-xs leading-relaxed">
          This group has no <span className="font-mono">allowInProduction</span>
          . This is a {production ? "production" : "development"} build, so it{" "}
          {production
            ? "throws unless VARIANTS_ALLOW_IN_PRODUCTION is set, and an error boundary shows the message"
            : "renders with its outline"}
          .
        </p>
        <div className={cn(field, "rounded-document min-h-12 p-3")}>
          {mounted && (
            <GuardBoundary>
              <Variants id="setup-guarded" label="Guarded">
                <Variant id="kept" label="Kept">
                  <p className="text-sm">Ship one variant, never the group.</p>
                </Variant>
                <Variant id="other" label="Other">
                  <p className="text-sm">
                    Replace the block with the chosen children.
                  </p>
                </Variant>
              </Variants>
            </GuardBoundary>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SetupPicker value={setupId} onChange={setSetupId} />
        <div className={cn(field, "rounded-document flex flex-col gap-1 p-3")}>
          <span className={cn(mono, "text-muted-foreground")}>
            {setup.file}
          </span>
          <pre className="overflow-x-auto">
            <code className={cn(mono, "text-foreground/90")}>{setup.code}</code>
          </pre>
        </div>
        <p role="status" className="text-muted-foreground text-xs">
          {probe === "checking"
            ? "Checking /__variants/ping on this site."
            : probe === "mounted"
              ? "The endpoints answer here, so notes are written into source."
              : "The endpoints are not mounted here, so notes stay in this tab."}
        </p>
      </section>
    </div>
  );
}
