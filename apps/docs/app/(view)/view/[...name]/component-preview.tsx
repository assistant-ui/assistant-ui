"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DemoStageContext } from "@/components/demo/elements/demo-stage";
import {
  loadLibraryStates,
  type LibraryState,
} from "@/components/pages/library/demos/states";
import {
  isPreviewMessage,
  PREVIEW_MESSAGE,
  type PreviewMessage,
} from "@/components/pages/library/preview-message";
import { WiredLookContext } from "@/components/pages/library/demos/wired/wired-thread";
import { ThemeStyle } from "@/components/pages/library/themes/theme-style";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};
const readSearch = () => window.location.search;
const readServerSearch = () => "";

/** The fixture of one state of the element `slug`, once its module has loaded. */
function useFixture(slug: string, key: string | null) {
  const [loaded, setLoaded] = useState<{
    id: string;
    Fixture: LibraryState["Component"];
  } | null>(null);
  const id = `${slug}:${key}`;

  useEffect(() => {
    if (!key) return;
    let current = true;
    loadLibraryStates(slug).then(
      (states) => {
        if (!current) return;
        setLoaded({
          id: `${slug}:${key}`,
          Fixture: states?.find((state) => state.key === key)?.Component,
        });
      },
      (error: unknown) =>
        console.error(`Could not load the states of ${slug}`, error),
    );
    return () => {
      current = false;
    };
  }, [slug, key]);

  return loaded?.id === id ? loaded.Fixture : undefined;
}

/** The demo's stage, played and paused from the viewer around the frame. */
function FrameStage({
  live,
  children,
}: {
  /** Whether the frame shows the live demo, not a still of one state. */
  live: boolean;
  children: ReactNode;
}) {
  const [stopped, setStopped] = useState(false);
  const [playing, setPlaying] = useState(true);
  const controls = useMemo(() => ({ stopped, setPlaying }), [stopped]);
  const [look, setLook] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!isPreviewMessage(event.data)) return;
      if ("action" in event.data) setStopped(true);
      if ("look" in event.data) setLook(event.data.look);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const moving = live && playing && !stopped;
  useEffect(() => {
    window.parent.postMessage(
      { type: PREVIEW_MESSAGE, playing: moving } satisfies PreviewMessage,
      window.location.origin,
    );
  }, [moving]);

  return (
    <DemoStageContext.Provider value={controls}>
      <WiredLookContext.Provider value={look}>
        <div className="flex h-full w-full items-center justify-center">
          {children}
        </div>
      </WiredLookContext.Provider>
    </DemoStageContext.Provider>
  );
}

export function ComponentPreview({
  name,
  wide,
}: {
  name: string;
  wide: boolean;
}) {
  const search = useSyncExternalStore(subscribe, readSearch, readServerSearch);
  const params = new URLSearchParams(search);
  const [slug = name, variant] = name.split("/");
  const Fixture = useFixture(slug, params.get("state"));

  return (
    <TooltipProvider>
      <ThemeStyle />
      <div className={cn("h-full w-full", !wide && "p-6")}>
        <FrameStage live={!Fixture}>
          {Fixture ? (
            <Fixture variant={variant} />
          ) : (
            <LibraryDemo demo={name} />
          )}
        </FrameStage>
      </div>
    </TooltipProvider>
  );
}
