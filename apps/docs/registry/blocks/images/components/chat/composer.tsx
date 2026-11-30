"use client";

import {
  SimpleImageAttachmentAdapter,
  useAui,
  useAuiState,
  type Attachment,
} from "@assistant-ui/react";
import { BookOpenIcon, ImageIcon, QuoteIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerAttachmentChip,
  ComposerAttachments,
  ComposerBar,
  ComposerCommandItem,
  ComposerInput,
  ComposerMenu,
  ComposerModelItem,
  ComposerModelTrigger,
  ComposerSend,
  ComposerToolbar,
  useSlashMatches,
  type ComposerAttachment,
  type ComposerCommand,
} from "@/components/assistant-ui/elements/composer";
import { DraftRestore } from "@/components/assistant-ui/elements/draft-restore";
import { MessageQueue } from "@/components/assistant-ui/elements/message-queue";
import { MobileComposer } from "@/components/assistant-ui/elements/mobile-composer";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useIsMobile } from "@/hooks/use-mobile";
import { countSent, readDrafts, since, writeDraft } from "../../lib/activity";
import { IMAGE_PROMPTS } from "../../lib/image-prompts";
import { MODELS, modelOf, QUALITIES, SIZES, sizeOf } from "../../lib/models";
import { updateSettings, useSettings } from "../../lib/settings";
import { cn } from "@/lib/utils";
import { openPage, openPrompts } from "./overlays";

/** Reference pictures: attached to a request, they are what the next picture starts from. */
export const attachments = new SimpleImageAttachmentAdapter();

const PROMPTS_COMMAND = {
  name: "prompts",
  description: "Open the prompt library",
  icon: BookOpenIcon,
  prompt: "",
};

/** Every slash command and the request it fills in: a kind of picture each. */
const COMMANDS: readonly (ComposerCommand & { prompt: string })[] = [
  ...IMAGE_PROMPTS.map((entry) => ({
    name: entry.command,
    description: entry.title,
    icon: ImageIcon,
    prompt: entry.prompt,
  })),
  PROMPTS_COMMAND,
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

export function ChatComposer() {
  const isMobile = useIsMobile();
  return (
    <div className="flex flex-col gap-2">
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
  return {
    canSend,
    send: () => {
      if (!canSend) return;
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
  const isNew = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.status !== "regular",
  );
  const chosen = useSettings();
  const { canSend, send } = useSend();
  const addFiles = useAddFiles();
  const [modelsOpen, setModelsOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [dismissed, setDismissed] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const commands = COMMANDS;
  const slash = useSlashMatches(text, commands);
  const menu = dismissed !== text && slash.length > 0 ? "slash" : null;
  const options = menu === "slash" ? slash : [];
  const active = Math.min(highlight, Math.max(0, options.length - 1));

  // A page that frames the app keeps its focus; focus moving into a frame scrolls that page to it.
  useEffect(() => {
    if (window.self === window.top) inputRef.current?.focus();
  }, []);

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
      setText(
        commands.find((entry) => entry.name === command.name)?.prompt ?? "",
      );
    }
    inputRef.current?.focus();
  };

  const current = modelOf(chosen.model);

  return (
    <Composer ref={rootRef} className="max-w-none">
      <ComposerMenu
        open={menu !== null}
        role="listbox"
        aria-label="Commands"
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
      </ComposerMenu>
      <ComposerMenu
        open={modelsOpen}
        id={MODELS_ID}
        role="menu"
        aria-label="Picture settings"
        aria-hidden={!modelsOpen}
        inert={!modelsOpen}
        className="max-h-80 w-72 overflow-y-auto"
      >
        <MenuLabel>model</MenuLabel>
        {MODELS.map((entry) => (
          <ComposerModelItem
            key={entry.id}
            entry={{ name: entry.name, meta: entry.detail }}
            selected={entry.id === chosen.model}
            role="menuitemradio"
            aria-checked={entry.id === chosen.model}
            onClick={() => updateSettings({ model: entry.id })}
          />
        ))}
        <MenuLabel>size</MenuLabel>
        {SIZES.map((entry) => (
          <ComposerModelItem
            key={entry.key}
            entry={{ name: entry.label, meta: entry.size.replace("x", " × ") }}
            selected={entry.key === chosen.size}
            role="menuitemradio"
            aria-checked={entry.key === chosen.size}
            onClick={() => updateSettings({ size: entry.key })}
          />
        ))}
        <MenuLabel>quality</MenuLabel>
        {QUALITIES.map((entry) => (
          <ComposerModelItem
            key={entry.key}
            entry={{ name: entry.label, meta: entry.detail }}
            selected={entry.key === chosen.quality}
            role="menuitemradio"
            aria-checked={entry.key === chosen.quality}
            onClick={() => updateSettings({ quality: entry.key })}
          />
        ))}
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
        <ComposerInput
          ref={inputRef}
          data-composer-input
          aria-label="Message"
          aria-autocomplete="list"
          aria-expanded={menu !== null}
          placeholder={
            running
              ? "Add a message to send next"
              : "Describe a picture, or type / to pick a kind"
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
        <ComposerToolbar>
          <ComposerActions>
            <ComposerAttachButton onClick={() => fileInput.current?.click()} />
            <ComposerModelTrigger
              model={`${current.short} · ${sizeOf(chosen.size).label} · ${
                QUALITIES.find((entry) => entry.key === chosen.quality)
                  ?.label ?? ""
              }`}
              open={modelsOpen}
              aria-haspopup="menu"
              aria-controls={MODELS_ID}
              onClick={() => setModelsOpen((open) => !open)}
            />
          </ComposerActions>
          <ComposerActions>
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

const PHONE_ACTIONS = ["Prompts", "Images"] as const;

/** On a phone: the Mobile composer, with quick actions above the keyboard. */
function PhoneComposer() {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const running = useAuiState((s) => s.thread.isRunning);
  const { send } = useSend();
  const addFiles = useAddFiles();
  const [focused, setFocused] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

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
        actions={PHONE_ACTIONS}
        onFocus={() => setFocused(true)}
        onValueChange={(value) => aui.composer().setText(value)}
        onSend={send}
        onStop={() => aui.thread().cancelRun()}
        onAttach={() => fileInput.current?.click()}
        onAction={(action) => {
          if (action === "Prompts") openPrompts();
          else if (action === "Images") openPage("images");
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

function MenuLabel({ children }: { children: string }) {
  return (
    <span
      role="presentation"
      className={cn(mono, "text-muted-foreground px-2.5 pt-1.5 pb-0.5")}
    >
      {children}
    </span>
  );
}
