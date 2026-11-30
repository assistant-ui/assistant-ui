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
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import {
  Composer,
  ComposerActions,
  ComposerAttachButton,
  ComposerAttachmentChip,
  ComposerAttachments,
  ComposerBar,
  ComposerInput,
  ComposerMenu,
  ComposerModelItem,
  ComposerModelTrigger,
  ComposerSend,
  ComposerToolbar,
  ComposerVoice,
  ComposerVoiceButton,
  type ComposerAttachment,
} from "@/components/assistant-ui/elements/composer";
import data from "../app/chat/data.json";
import { chooseModel, useModel } from "../lib/model-choice";

export const attachments = new CompositeAttachmentAdapter([
  new SimpleImageAttachmentAdapter(),
  new SimpleTextAttachmentAdapter(),
]);

const MODELS_ID = "chat-models";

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
      meta: attachment.status.message ?? "Couldn't add this file",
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
function useCanDictate() {
  return useSyncExternalStore(
    subscribeNever,
    WebSpeechDictationAdapter.isSupported,
    () => false,
  );
}

/** Closes a menu on a press outside `ref` or on Escape. */
function useDismiss(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, ref, close]);
}

export function ChatComposer() {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const files = useAuiState((s) => s.composer.attachments);
  const running = useAuiState((s) => s.thread.isRunning);
  const canSend = useAuiState((s) => s.composer.canSend);
  const dictating = useAuiState((s) => s.composer.dictation !== undefined);
  const model = useModel();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const voice = useCanDictate();
  const seconds = useSeconds(dictating);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useDismiss(menuOpen, rootRef, () => setMenuOpen(false));

  // A page that frames the app keeps its focus; focus moving into a frame scrolls that page to it.
  useEffect(() => {
    if (!dictating && window.self === window.top) inputRef.current?.focus();
  }, [dictating]);

  const send = () => {
    if (canSend) aui.composer().send();
  };
  const addFiles = (list: FileList | null) => {
    for (const file of Array.from(list ?? []))
      void aui
        .composer()
        .addAttachment(file)
        .catch(() => {});
  };
  const current =
    data.models.find((entry) => entry.id === model) ?? data.models[0]!;

  return (
    <Composer ref={rootRef} className="max-w-none">
      <ComposerMenu
        open={menuOpen}
        id={MODELS_ID}
        role="menu"
        aria-label="Models"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className="w-64"
      >
        {data.models.map((entry) => (
          <ComposerModelItem
            key={entry.id}
            entry={entry}
            selected={entry.id === model}
            role="menuitemradio"
            aria-checked={entry.id === model}
            onClick={() => {
              chooseModel(entry.id);
              setMenuOpen(false);
            }}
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
            aria-label="Message"
            placeholder="Ask anything"
            value={text}
            onChange={(event) => aui.composer().setText(event.target.value)}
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
              open={menuOpen}
              aria-haspopup="menu"
              aria-controls={MODELS_ID}
              onClick={() => setMenuOpen((open) => !open)}
            />
          </ComposerActions>
          <ComposerActions>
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
            <ComposerSend
              streaming={running}
              idle={!text.trim() && files.length === 0}
              disabled={!running && !canSend}
              onClick={() => (running ? aui.thread().cancelRun() : send())}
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
