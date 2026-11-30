"use client";

import {
  CompositeAttachmentAdapter,
  SimpleImageAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  useAui,
  useAuiState,
  WebSpeechDictationAdapter,
  type Attachment,
} from "@assistant-ui/react";
import {
  AudioLinesIcon,
  BookOpenIcon,
  ChartColumnIcon,
  CompassIcon,
  PenLineIcon,
  QuoteIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  ImageIcon,
  WrenchIcon,
  XIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  applyMention,
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerAttachmentChip,
  ComposerAttachments,
  ComposerBar,
  ComposerCommandItem,
  ComposerContext,
  ComposerInput,
  ComposerMenu,
  ComposerMenuItem,
  ComposerModelItem,
  ComposerModelTrigger,
  ComposerPersonItem,
  ComposerSend,
  ComposerToolbar,
  ComposerVoice,
  ComposerVoiceButton,
  useMentionMatches,
  useSlashMatches,
  type ComposerAttachment,
  type ComposerCommand,
  type ComposerPerson,
} from "@/components/assistant-ui/elements/composer";
import { DraftRestore } from "@/components/assistant-ui/elements/draft-restore";
import { MessageQueue } from "@/components/assistant-ui/elements/message-queue";
import { MobileComposer } from "@/components/assistant-ui/elements/mobile-composer";
import { QuotaBanner } from "@/components/assistant-ui/elements/quota-banner";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  countSent,
  DAILY_LIMIT,
  readDrafts,
  since,
  useSentToday,
  writeDraft,
} from "../../lib/activity";
import {
  SKILLS,
  useAdded,
} from "@/registry/blocks/marketplace-page/lib/marketplace";
import { PICTURE_KINDS } from "@/registry/blocks/images-page/lib/picture-kinds";
import {
  madePrompt,
  useCustomTools,
} from "@/registry/blocks/tools-page/lib/custom-tools";
import { findModel, priceLabel } from "../../lib/models";
import { CORE_SCENARIOS } from "../../lib/scripted/core";
import { updateSettings, useSettings } from "../../lib/settings";
import { FAMILIES } from "../../lib/tools";
import { cn } from "@/lib/utils";
import { openPrompts, openSettings, openUsage, openVoice } from "./overlays";

export const attachments = new CompositeAttachmentAdapter([
  new SimpleImageAttachmentAdapter(),
  new SimpleTextAttachmentAdapter(),
]);

const FAMILY_ICONS: Record<string, LucideIcon> = {
  "tool-use": WrenchIcon,
  knowledge: CompassIcon,
  structured: ChartColumnIcon,
  agents: SparklesIcon,
};

/** Every slash command and the message it fills in. */
export const COMMANDS: readonly (ComposerCommand & { prompt: string })[] = [
  ...CORE_SCENARIOS.flatMap((scenario) =>
    scenario.command
      ? [
          {
            name: scenario.command,
            description: scenario.title,
            icon: PenLineIcon,
            prompt: scenario.prompt,
          },
        ]
      : [],
  ),
  ...FAMILIES.flatMap((family) =>
    family.scenarios.flatMap((scenario) =>
      scenario.command
        ? [
            {
              name: scenario.command,
              description: scenario.title,
              icon: FAMILY_ICONS[family.id] ?? SparklesIcon,
              prompt: scenario.prompt,
            },
          ]
        : [],
    ),
  ),
  {
    name: "prompts",
    description: "Open the prompt library",
    icon: BookOpenIcon,
    prompt: "",
  },
];

/** Kinds of picture, each a / command that asks for one, unless a scenario already has its name. */
const PICTURE_COMMANDS = PICTURE_KINDS.filter(
  (kind) => !COMMANDS.some((command) => command.name === kind.command),
).map((kind) => ({
  name: kind.command,
  description: kind.title,
  icon: ImageIcon,
  prompt: `Make a picture: ${kind.prompt}`,
}));

const PEOPLE: readonly ComposerPerson[] = [
  { name: "Researcher", role: "agent" },
  { name: "Writer", role: "agent" },
  { name: "Coder", role: "agent" },
  { name: "Planner", role: "agent" },
];

const MODELS_ID = "composer-models";
const NEW_CHAT_DRAFT = "new";

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function toChip(attachment: Attachment): ComposerAttachment {
  const kind = attachment.type === "image" ? "image" : "text";
  if (attachment.status.type === "running")
    return { name: attachment.name, meta: "Adding", state: "uploading", kind };
  if (attachment.status.type === "incomplete")
    return {
      name: attachment.name,
      meta: "Couldn't add this file",
      state: "error",
      kind,
    };
  return {
    name: attachment.name,
    meta: attachment.file ? size(attachment.file.size) : attachment.type,
    state: "done",
    kind,
  };
}

/** Seconds since `active` turned on. */
function useSeconds(active: boolean) {
  const [seconds, setSeconds] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    setSeconds(0);
  }
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return seconds;
}

const subscribeNever = () => () => {};

/** Speech recognition is a browser feature, so the server answers no. */
export function useCanDictate() {
  return useSyncExternalStore(
    subscribeNever,
    WebSpeechDictationAdapter.isSupported,
    () => false,
  );
}

/** Rough tokens in the open chat, in thousands, for the context ring. */
function useUsage() {
  const chars = useAuiState((s) =>
    s.thread.messages.reduce(
      (sum, message) =>
        sum +
        message.content.reduce(
          (inner, part) =>
            inner +
            (part.type === "text" || part.type === "reasoning"
              ? part.text.length
              : part.type === "tool-call"
                ? part.argsText.length +
                  JSON.stringify(part.result ?? "").length
                : 0),
          0,
        ),
      0,
    ),
  );
  const { systemPrompt, model, models } = useSettings();
  const contextWindow = findModel(model, models).contextWindow;
  return {
    system: Math.max(1, Math.round((900 + systemPrompt.length) / 4000)),
    tools: 6,
    messages: Math.round(chars / 4000),
    total: Math.round((contextWindow ?? 128_000) / 1000),
  };
}

export function ChatComposer() {
  const isMobile = useIsMobile();
  return (
    <div className="flex flex-col gap-2">
      <Allowance />
      <Queue />
      <Draft />
      {isMobile ? <PhoneComposer /> : <DesktopComposer />}
    </div>
  );
}

function useSend() {
  const aui = useAui();
  const canSend = useAuiState((s) => s.composer.canSend);
  const running = useAuiState((s) => s.thread.isRunning);
  const used = useSentToday();
  return {
    canSend: canSend && used < DAILY_LIMIT,
    send: () => {
      if (!canSend || used >= DAILY_LIMIT) return;
      const text = aui.composer().getState().text.trim();
      if (text === "/prompts") {
        aui.composer().setText("");
        openPrompts();
        return;
      }
      aui.composer().send(running ? { steer: false } : undefined);
      countSent();
      writeDraft(NEW_CHAT_DRAFT, "");
    },
  };
}

function useAddFiles() {
  const aui = useAui();
  return (list: FileList | null) => {
    for (const file of Array.from(list ?? []))
      void aui
        .composer()
        .addAttachment(file)
        .catch(() => {});
  };
}

function DesktopComposer() {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const files = useAuiState((s) => s.composer.attachments);
  const quote = useAuiState((s) => s.composer.quote);
  const running = useAuiState((s) => s.thread.isRunning);
  const dictating = useAuiState((s) => s.composer.dictation !== undefined);
  const isNew = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.status !== "regular",
  );
  const { model, models } = useSettings();
  const { canSend, send } = useSend();
  const addFiles = useAddFiles();
  const usage = useUsage();
  const voice = useCanDictate();
  const seconds = useSeconds(dictating);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [dismissed, setDismissed] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const added = useAdded();
  const madeTools = useCustomTools();
  const commands = useMemo(
    () => [
      ...SKILLS.flatMap((skill) =>
        added[skill.id]
          ? [
              {
                name: skill.command,
                description: skill.name,
                icon: ZapIcon,
                prompt: skill.prompt,
              },
            ]
          : [],
      ),
      ...madeTools.flatMap((tool) =>
        tool.on && !COMMANDS.some((command) => command.name === tool.name)
          ? [
              {
                name: tool.name,
                description: tool.description,
                icon: WrenchIcon,
                prompt: madePrompt(tool),
              },
            ]
          : [],
      ),
      ...COMMANDS,
      ...PICTURE_COMMANDS,
    ],
    [added, madeTools],
  );
  const slash = useSlashMatches(text, commands);
  const mentions = useMentionMatches(text, PEOPLE);
  const menu =
    dismissed === text
      ? null
      : slash.length > 0
        ? "slash"
        : mentions.length > 0
          ? "mention"
          : null;
  const options = menu === "slash" ? slash : menu === "mention" ? mentions : [];
  const active = Math.min(highlight, Math.max(0, options.length - 1));

  // A page that frames the app keeps its focus; focus moving into a frame scrolls that page to it.
  useEffect(() => {
    if (!dictating && window.self === window.top) inputRef.current?.focus();
  }, [dictating]);

  useEffect(() => {
    if (!modelsOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node))
        setModelsOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [modelsOpen]);

  const setText = (value: string) => {
    aui.composer().setText(value);
    setHighlight(0);
    if (isNew) writeDraft(NEW_CHAT_DRAFT, value);
  };

  const pick = (index: number) => {
    if (menu === "slash") {
      const command = slash[index];
      if (!command) return;
      if (command.name === "prompts") {
        setText("");
        openPrompts();
        return;
      }
      setText(commands.find((entry) => entry.name === command.name)!.prompt);
    } else if (menu === "mention") {
      const person = mentions[index];
      if (person) setText(applyMention(text, person.name));
    }
    inputRef.current?.focus();
  };

  const current = findModel(model, models);

  return (
    <Composer ref={rootRef} className="max-w-none">
      <ComposerMenu
        open={menu !== null}
        role="listbox"
        aria-label={menu === "mention" ? "People" : "Commands"}
        aria-hidden={menu === null}
        inert={menu === null}
        className="max-h-72 w-96 overflow-y-auto"
      >
        {menu === "slash" &&
          slash.map((command, index) => (
            <ComposerCommandItem
              key={command.name}
              command={command}
              active={index === active}
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => pick(index)}
            />
          ))}
        {menu === "mention" &&
          mentions.map((person, index) => (
            <ComposerPersonItem
              key={person.name}
              person={person}
              active={index === active}
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => pick(index)}
            />
          ))}
      </ComposerMenu>
      <ComposerMenu
        open={modelsOpen}
        id={MODELS_ID}
        role="menu"
        aria-label="Models"
        aria-hidden={!modelsOpen}
        inert={!modelsOpen}
        className="max-h-80 w-72 overflow-y-auto"
      >
        {models.map((entry) => (
          <ComposerModelItem
            key={entry.id}
            entry={{
              name: entry.name,
              meta: priceLabel(entry),
            }}
            selected={entry.id === model}
            role="menuitemradio"
            aria-checked={entry.id === model}
            onClick={() => {
              updateSettings({ model: entry.id });
              setModelsOpen(false);
            }}
          />
        ))}
        <ComposerMenuItem
          role="menuitem"
          className="text-muted-foreground"
          onClick={() => {
            setModelsOpen(false);
            openSettings("model");
          }}
        >
          <SlidersHorizontalIcon className="size-3.5 shrink-0" />
          <span className="flex-1 text-start">Choose models…</span>
        </ComposerMenuItem>
      </ComposerMenu>
      <ComposerBar
        dragActive={dragging}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
      >
        {quote && (
          <div
            className={cn(
              field,
              "text-muted-foreground flex items-start gap-2 rounded-[14px] py-2 ps-3 pe-1.5 text-xs",
            )}
          >
            <QuoteIcon className="mt-0.5 size-3.5 shrink-0" />
            <span className="line-clamp-2 flex-1">{quote.text}</span>
            <TooltipIconButton
              tooltip="Remove quote"
              side="top"
              onClick={() => aui.composer().setQuote(undefined)}
            >
              <XIcon />
            </TooltipIconButton>
          </div>
        )}
        {files.length > 0 && (
          <ComposerAttachments>
            {files.map((file) => (
              <ComposerAttachmentChip
                key={file.id}
                attachment={toChip(file)}
                onRemove={() =>
                  void aui.composer().attachment({ id: file.id }).remove()
                }
              />
            ))}
          </ComposerAttachments>
        )}
        {dictating ? (
          <ComposerVoice recording seconds={seconds} />
        ) : (
          <ComposerInput
            ref={inputRef}
            data-composer-input
            aria-label="Message"
            aria-autocomplete="list"
            aria-expanded={menu !== null}
            placeholder={
              running
                ? "Add a message to send next"
                : "Ask anything, / for commands"
            }
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (menu === null) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                setHighlight((active + step + options.length) % options.length);
              } else if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                pick(active);
              } else if (event.key === "Escape") {
                event.preventDefault();
                setDismissed(text);
              }
            }}
            onPaste={(event) => {
              if (event.clipboardData.files.length === 0) return;
              event.preventDefault();
              addFiles(event.clipboardData.files);
            }}
            onSubmit={send}
          />
        )}
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={() => fileInput.current?.click()} />
            <ComposerModelTrigger
              model={current.name}
              open={modelsOpen}
              aria-haspopup="menu"
              aria-controls={MODELS_ID}
              onClick={() => setModelsOpen((open) => !open)}
            />
          </ComposerActions>
          <ComposerActions>
            <ComposerContext usage={usage} />
            {voice && (
              <ComposerVoiceButton
                active={dictating}
                onClick={() =>
                  dictating
                    ? aui.composer().stopDictation()
                    : aui.composer().startDictation()
                }
              />
            )}
            {voice && (
              <TooltipIconButton
                tooltip="Talk with voice"
                side="top"
                onClick={openVoice}
              >
                <AudioLinesIcon />
              </TooltipIconButton>
            )}
            <ComposerSend
              streaming={running && !text.trim()}
              idle={!text.trim() && files.length === 0}
              disabled={!running && !canSend}
              onClick={() =>
                running && !text.trim() ? aui.thread().cancelRun() : send()
              }
            />
          </ComposerActions>
        </ComposerToolbar>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept={attachments.accept}
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </ComposerBar>
    </Composer>
  );
}

const PHONE_ACTIONS = ["Prompts", "Voice", "Explain", "Chart"] as const;

/** On a phone: the Mobile composer, with quick actions above the keyboard. */
function PhoneComposer() {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const running = useAuiState((s) => s.thread.isRunning);
  const { send } = useSend();
  const addFiles = useAddFiles();
  const voice = useCanDictate();
  const [focused, setFocused] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const actions = useMemo(
    () => PHONE_ACTIONS.filter((action) => action !== "Voice" || voice),
    [voice],
  );

  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setFocused(false);
      }}
    >
      <MobileComposer
        className="max-w-none"
        value={text}
        keyboardOpen={focused}
        running={running}
        actions={actions}
        onFocus={() => setFocused(true)}
        onValueChange={(value) => aui.composer().setText(value)}
        onSend={send}
        onStop={() => aui.thread().cancelRun()}
        onAttach={() => fileInput.current?.click()}
        onAction={(action) => {
          if (action === "Prompts") openPrompts();
          else if (action === "Voice") openVoice();
          else if (action === "Explain")
            aui
              .composer()
              .setText("Explain how a heat pump works, in plain words.");
          else if (action === "Chart") {
            const chart = COMMANDS.find((entry) => entry.name === "chart");
            aui.composer().setText(chart?.prompt ?? "/chart");
          }
        }}
      />
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept={attachments.accept}
        onChange={(event) => {
          addFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** Messages sent while a reply runs wait here, and can be taken back. */
function Queue() {
  const aui = useAui();
  const queue = useAuiState((s) => s.composer.queue);
  const running = useAuiState((s) => {
    const last = s.thread.messages.findLast((m) => m.role === "user");
    const part = last?.content.find((entry) => entry.type === "text");
    return part?.type === "text" ? part.text : "";
  });
  if (queue.length === 0) return null;
  return (
    <MessageQueue
      className="max-w-none"
      running={running}
      queued={queue.map((item) => ({ id: item.id, text: item.prompt }))}
      onCancel={(id) => aui.composer().queueItem({ id }).remove()}
    />
  );
}

/** A message typed into a new chat and not sent comes back after a reload. */
function Draft() {
  const aui = useAui();
  const empty = useAuiState((s) => s.composer.text === "");
  const isNew = useAuiState((s) => s.thread.isEmpty);
  const [saved, setSaved] = useState<{ text: string; savedAt: number } | null>(
    null,
  );
  useEffect(() => {
    const draft = readDrafts()[NEW_CHAT_DRAFT];
    // The draft lives in the browser, so it can only be read after mounting.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft) setSaved(draft);
  }, []);
  if (!saved || !empty || !isNew) return null;
  return (
    <DraftRestore
      className="max-w-none"
      draft={saved.text}
      savedAt={`${since(saved.savedAt) || "now"} ago`.replace(
        "now ago",
        "just now",
      )}
      onRestore={() => {
        aui.composer().setText(saved.text);
        setSaved(null);
      }}
      onDiscard={() => {
        writeDraft(NEW_CHAT_DRAFT, "");
        setSaved(null);
      }}
    />
  );
}

/** The daily allowance, once most of it is used. */
function Allowance() {
  const used = useSentToday();
  if (used < DAILY_LIMIT - 10) return null;
  const hours = 24 - new Date().getHours();
  return (
    <QuotaBanner
      className="max-w-none"
      used={used}
      limit={DAILY_LIMIT}
      unit="messages"
      resetsIn={`${hours}h`}
      upgradeLabel="See usage"
      onUpgrade={openUsage}
    />
  );
}
