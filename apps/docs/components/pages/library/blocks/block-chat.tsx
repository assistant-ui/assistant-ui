"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  Composer,
  ComposerBar,
  ComposerInput,
  ComposerSend,
} from "@/components/assistant-ui/elements/composer";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { DemoStageContext } from "@/components/demo/elements/demo-stage";
import {
  PREVIEW_MESSAGE,
  type PreviewMessage,
} from "@/components/pages/library/preview-message";
import { cn } from "@/lib/utils";

/** The look the viewer's switch picked. Undefined until it says. */
export const BlockLookContext = createContext<string | undefined>(undefined);

export function useBlockLook() {
  return useContext(BlockLookContext);
}

/** Tells the viewer which state the block is in, for the caption under it. */
export function useBlockStatus(label: string, note: string) {
  const stage = useContext(DemoStageContext);
  useEffect(() => stage?.setPlaying(false), [stage]);
  useEffect(() => {
    window.parent.postMessage(
      {
        type: PREVIEW_MESSAGE,
        status: { label, note },
      } satisfies PreviewMessage,
      window.location.origin,
    );
  }, [label, note]);
}

/** The small conversation every block is built on: starters and a composer below, the reader's message and the element's answer above. */
export function BlockChat({
  starters,
  placeholder,
  hint,
  prompt,
  running,
  onSend,
  onStop,
  children,
}: {
  starters: readonly string[];
  placeholder: string;
  /** What the stage says before anything is sent. */
  hint: string;
  /** The message on show. Null before the first one. */
  prompt: string | null;
  running: boolean;
  onSend: (prompt: string) => void;
  onStop: () => void;
  /** The element's answer to the message. */
  children: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const send = (text = draft) => {
    const next = text.trim();
    if (!next) return;
    setDraft("");
    onSend(next);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center">
      <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center pb-28">
        {prompt === null ? (
          <p className="text-muted-foreground max-w-xs text-center text-sm text-pretty">
            {hint}
          </p>
        ) : (
          <div className="flex w-full max-w-md flex-col gap-5">
            <p
              className={cn(
                paper,
                "max-w-[85%] self-end rounded-2xl px-3.5 py-2 text-sm",
              )}
            >
              {prompt}
            </p>
            <div className="flex min-h-28 flex-col items-start gap-3">
              {children}
            </div>
          </div>
        )}
      </div>
      <Composer className="absolute bottom-0 flex max-w-md flex-col items-center gap-3">
        {!running && (
          <Suggestions
            suggestions={starters}
            selectedSuggestion={null}
            cycle={0}
            onSuggestion={send}
          />
        )}
        <ComposerBar className="flex-row items-center gap-1 p-1.5 shadow-sm">
          <ComposerInput
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onSubmit={() => send()}
            placeholder={placeholder}
            aria-label="Message"
            className="min-h-8"
          />
          <ComposerSend
            streaming={running}
            idle={draft.trim() === ""}
            onClick={running ? onStop : () => send()}
          />
        </ComposerBar>
      </Composer>
    </div>
  );
}

/** Counts up while `running`, in steps of `ms`, from zero each time `key` changes. */
export function useTicks(running: boolean, ms: number, key: unknown) {
  const [state, setState] = useState({ key, ticks: 0 });
  const ticks = state.key === key ? state.ticks : 0;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(
      () =>
        setState((current) => ({
          key,
          ticks: (current.key === key ? current.ticks : 0) + 1,
        })),
      ms,
    );
    return () => clearInterval(id);
  }, [running, ms, key]);

  return ticks;
}
