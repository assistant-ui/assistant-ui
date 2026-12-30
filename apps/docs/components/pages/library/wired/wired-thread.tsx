"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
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
export const WiredLookContext = createContext<string | undefined>(undefined);

export function useWiredLook() {
  return useContext(WiredLookContext);
}

/** Tells the viewer which state the demo is in, for the caption under it. */
export function useWiredStatus(label: string, note: string) {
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

/** Lays a wired demo's starters out in one row, which scrolls sideways when they outgrow the thread. */
export const starterRow =
  "max-w-full flex-nowrap justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>button]:shrink-0 [&>button]:whitespace-nowrap";

/** The small thread every wired demo is built on: starters and a composer below, the reader's message and the element's answer above. */
export function WiredThread({
  starters,
  placeholder,
  hint,
  prompt,
  running,
  onSend,
  onStop,
  composerTools,
  aboveComposer,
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
  /** An element that belongs in the composer bar, drawn beside send. */
  composerTools?: ReactNode;
  /** An element that sits on top of the composer bar, such as a banner or a queue. */
  aboveComposer?: ReactNode;
  /** The element's answer to the message. */
  children: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);
  // The answer grows as it streams, so the thread follows its end the way a
  // chat does, and lets go while the reader has scrolled up.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller && followingRef.current)
      scroller.scrollTop = scroller.scrollHeight;
  });
  const send = (text = draft) => {
    const next = text.trim();
    if (!next) return;
    setDraft("");
    followingRef.current = true;
    onSend(next);
  };

  return (
    <div className="flex h-full w-full flex-col items-center">
      <div
        ref={scrollerRef}
        onScroll={(event) => {
          const scroller = event.currentTarget;
          followingRef.current =
            scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <
            8;
        }}
        className="min-h-0 w-full flex-1 [scrollbar-width:none] overflow-y-auto [&::-webkit-scrollbar]:hidden"
      >
        <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center py-4">
          {prompt === null ? (
            <p className="text-muted-foreground mx-auto max-w-xs text-center text-sm text-pretty">
              {hint}
            </p>
          ) : (
            <div className="flex w-full flex-col gap-5">
              <p
                className={cn(
                  paper,
                  "max-w-[85%] shrink-0 self-end rounded-2xl px-3.5 py-2 text-sm break-words",
                )}
              >
                {prompt}
              </p>
              <div className="flex min-h-28 w-full min-w-0 flex-col items-start gap-3 *:max-w-full *:shrink-0">
                {children}
              </div>
            </div>
          )}
        </div>
      </div>
      <Composer className="flex max-w-md shrink-0 flex-col items-center gap-3 pt-3">
        {!running && (
          <Suggestions
            suggestions={starters}
            selectedSuggestion={null}
            cycle={0}
            onSuggestion={send}
            className={starterRow}
          />
        )}
        {aboveComposer}
        <ComposerBar className="flex-row items-center gap-1 p-1.5 shadow-sm">
          <ComposerInput
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onSubmit={() => send()}
            placeholder={placeholder}
            aria-label="Message"
            className="min-h-8"
          />
          {composerTools}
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

/**
 * Counts up while `running`, in steps of `ms`, from zero each time `key` changes,
 * and stops at `limit`, the tick after which the demo has nothing left to show.
 */
export function useTicks(
  running: boolean,
  ms: number,
  key: unknown,
  limit = Number.POSITIVE_INFINITY,
) {
  const [state, setState] = useState({ key, ticks: 0 });
  const ticks = state.key === key ? state.ticks : 0;
  const active = running && ticks < limit;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(
      () =>
        setState((current) => ({
          key,
          ticks: (current.key === key ? current.ticks : 0) + 1,
        })),
      ms,
    );
    return () => clearInterval(id);
  }, [active, ms, key]);

  return ticks;
}
