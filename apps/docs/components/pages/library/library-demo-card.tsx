"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import {
  BookmarkIcon,
  CheckIcon,
  EllipsisIcon,
  FullscreenIcon,
  PauseIcon,
  RotateCwIcon,
} from "lucide-react";
import {
  floating,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
} from "@/components/assistant-ui/elements/surfaces";
import { DemoStageContext } from "@/components/demo/elements/demo-stage";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  ChecksPanel,
  ChecksRing,
  countChecks,
  DemoCardStage,
  DEMO_CARDS,
  type CardSpan,
  useViewResults,
  VIEWS,
  viewHost,
  type ViewResult,
} from "@/components/pages/library/checks/checks-panel";
import type { CheckGroup } from "@/components/pages/library/checks/element-checks";
import type { InstallBuild } from "@/components/pages/library/install";
import {
  InstallItems,
  separator,
} from "@/components/pages/library/install-menu";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { Menu } from "@base-ui/react/menu";
import { DEFAULT_STATE_KEY } from "@/components/demo/elements/states/types";
import { BLOCK_LOOKS } from "@/components/pages/library/blocks/blocks";
import { WIRED_LOOKS } from "@/components/pages/library/demos/wired/wired";
import {
  capsule,
  control,
  DemoChoices,
  FULL_PREVIEW_PATH,
  menuItem,
  MenuPopup,
  SaveButton,
  useElementStates,
  withState,
} from "@/components/pages/library/preview-stage";
import { WiredLookContext } from "@/components/pages/library/demos/wired/wired-thread";
import { PlatformBadge } from "@/components/pages/library/platform-badge";
import { useSavedItems } from "@/components/pages/library/saved-items";
import { cn } from "@/lib/utils";

/**
 * The item's checks behind a ring that fills as they pass. The card measures
 * its own demo; the page views load once the list is first opened.
 */
function CardChecks({
  title,
  demo,
  card,
  checks,
}: {
  title: string;
  demo: string;
  card: ViewResult | null;
  checks: readonly CheckGroup[];
}) {
  const [asked, setAsked] = useState(false);
  const { hostRef, views: pageViews } = useViewResults(
    asked ? `/view/${demo}` : null,
  );
  const views = [...(pageViews ?? []), ...(card ? [card] : [])];
  const count = countChecks(views, checks, asked ? VIEWS.length : 1);
  const summary = count.measuring
    ? `Checks: ${count.passed} of ${count.total} pass so far`
    : `Checks: ${count.passed} of ${count.total} pass`;

  return (
    <>
      <Popover.Root onOpenChange={(open) => open && setAsked(true)}>
        <Popover.Trigger
          render={
            <TooltipIconButton
              tooltip={summary}
              side="top"
              className="ms-auto rounded-[var(--lib-press,9999px)] opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 motion-reduce:transition-none"
            />
          }
        >
          <ChecksRing {...count} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align="end"
            sideOffset={8}
            collisionPadding={8}
            className="z-50 outline-none"
          >
            <Popover.Popup
              className={cn(
                floating,
                "text-popover-foreground flex max-h-(--available-height) w-80 max-w-[calc(100vw-2rem)] origin-(--transform-origin) flex-col gap-4 overflow-y-auto rounded-[var(--lib-float,18px)] p-4 outline-none",
                "transition-[opacity,scale] duration-150 data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:transition-none",
              )}
            >
              <Popover.Title className="text-xs font-medium">
                {title} checks
              </Popover.Title>
              <ChecksPanel views={views} checks={checks} />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <div ref={hostRef} aria-hidden className={viewHost} />
    </>
  );
}

type CardExample = { name: string; label: string | null };

/** The card's other actions behind a menu: install the item, or open its demo in a new tab. */
function CardMore({
  title,
  build,
  fullHref,
}: {
  title: string;
  build: InstallBuild | undefined;
  fullHref: string;
}) {
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          render={
            <TooltipIconButton
              tooltip={`More for ${title}`}
              side="top"
              className="rounded-[var(--lib-press,9999px)] opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 motion-reduce:transition-none"
            />
          }
        >
          {isCopied ? <CheckIcon /> : <EllipsisIcon />}
        </Menu.Trigger>
        <MenuPopup side="bottom" align="end" className="min-w-44">
          {build && (
            <>
              <InstallItems build={build} onCopy={copyToClipboard} />
              <Menu.Separator className={separator} />
            </>
          )}
          <Menu.Item
            className={menuItem}
            render={<a href={fullHref} target="_blank" rel="noreferrer" />}
          >
            <FullscreenIcon />
            Open in a new tab
          </Menu.Item>
        </MenuPopup>
      </Menu.Root>
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Copied" : ""}
      </span>
    </>
  );
}

/** One Library item as a card: its first demo running live above its name and description. */
export function LibraryDemoCard({
  href,
  title,
  description,
  demo,
  examples,
  span,
  platforms,
  builds,
  checks,
}: {
  href: string;
  title: string;
  description: string;
  /** The demo's key in `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
  demo: string;
  /** Every look of the item, the first being `demo`. */
  examples: readonly CardExample[];
  /** Whether the card spans its row, for a demo taller than a card. */
  span: CardSpan;
  /** The platforms the item ships on, each drawn as a badge. */
  platforms: readonly string[];
  /** Each build the item installs as; empty when no command installs it. */
  builds: readonly InstallBuild[];
  /** What the viewer checks in the item's files; empty for items it does not check. */
  checks: readonly CheckGroup[];
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [card, setCard] = useState<ViewResult | null>(null);
  const size = DEMO_CARDS[span];
  const [exampleName, setExampleName] = useState(demo);
  const [chosenState, setChosenState] = useState<string>(DEFAULT_STATE_KEY);
  const [chosenLook, setChosenLook] = useState<string | null>(null);
  const example = examples.find((entry) => entry.name === exampleName) ?? {
    name: demo,
    label: null,
  };
  const [slug, variant] = example.name.split("/");
  // A block or a wired demo is its own whole preview: the reader reaches each state by using it.
  const looks = WIRED_LOOKS[example.name] ?? BLOCK_LOOKS[example.name];
  const states = useElementStates(mounted && !looks ? slug : undefined)?.filter(
    (state) =>
      !state.only || (variant !== undefined && state.only.includes(variant)),
  );
  const state = states?.find((entry) => entry.key === chosenState);
  const stateKey = state?.key ?? DEFAULT_STATE_KEY;
  const Fixture = stateKey === DEFAULT_STATE_KEY ? undefined : state?.Component;
  const block = looks && {
    looks,
    look: looks.find((entry) => entry.key === chosenLook) ?? looks[0],
  };
  const shown = example.name === demo && !Fixture && !chosenLook;
  const [epoch, setEpoch] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [running, setRunning] = useState(true);
  const stage = useMemo(() => ({ stopped, setPlaying: setRunning }), [stopped]);
  const playing = running && !stopped;
  const saved = useSavedItems().some((entry) => entry.href === href);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn(
        "group/card flex min-w-0 flex-col",
        span > 1 && "sm:col-span-2",
        span === 3 && "xl:col-span-3",
      )}
    >
      <div
        style={{ height: size.height }}
        className="border-foreground/10 bg-background group-hover/card:border-foreground/20 relative flex items-center justify-center overflow-hidden rounded-[var(--lib-frame,12px)] border p-6 transition-colors motion-reduce:transition-none"
      >
        <DemoChoices
          examples={examples}
          example={example}
          onExample={setExampleName}
          states={states}
          stateKey={stateKey}
          onState={setChosenState}
          block={block}
          onLook={setChosenLook}
          className="bg-background absolute inset-x-0 bottom-0 z-10 [scrollbar-width:none] flex-nowrap overflow-x-auto border-t opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100 motion-reduce:transition-none [&>*]:shrink-0 [&>*]:flex-nowrap"
        />
        {mounted && (
          <DemoStageContext.Provider value={stage}>
            <WiredLookContext.Provider value={block?.look.key}>
              {shown ? (
                <DemoCardStage
                  key={epoch}
                  demo={demo}
                  card={size}
                  onMeasure={setCard}
                />
              ) : (
                <DemoCardStage key={epoch} demo={example.name}>
                  {Fixture ? <Fixture variant={variant} /> : undefined}
                </DemoCardStage>
              )}
            </WiredLookContext.Provider>
          </DemoStageContext.Provider>
        )}
        {saved && (
          <div
            aria-hidden
            className={cn(
              capsule,
              "pointer-events-none absolute end-3 top-3 z-10 transition-opacity group-focus-within/card:opacity-0 group-hover/card:opacity-0 motion-reduce:transition-none",
            )}
          >
            <span className={cn(control, "flex items-center justify-center")}>
              <BookmarkIcon className="size-4 fill-current" />
            </span>
          </div>
        )}
        <div
          role="toolbar"
          aria-label={`${title} actions`}
          className={cn(
            capsule,
            "absolute end-3 top-3 z-10 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100 motion-reduce:transition-none",
          )}
        >
          {!Fixture && (
            <TooltipIconButton
              tooltip={playing ? "Pause" : "Replay"}
              side="bottom"
              onClick={() => {
                if (playing) setStopped(true);
                else {
                  setEpoch((key) => key + 1);
                  setStopped(false);
                  setRunning(true);
                }
              }}
              className={cn(control, "grid")}
            >
              <PauseIcon
                className={cn(iconSwap, playing ? iconSwapIn : iconSwapOut)}
              />
              <RotateCwIcon
                className={cn(
                  iconSwap,
                  "transition-[opacity,scale,filter,rotate] duration-500",
                  playing ? iconSwapOut : iconSwapIn,
                )}
                style={{ rotate: `${epoch * 360}deg` }}
              />
            </TooltipIconButton>
          )}
          <SaveButton item={{ title, href, builds }} side="bottom" />
        </div>
      </div>
      <div className="mt-3 flex h-6 items-center gap-1.5">
        <Link
          href={href}
          className="group/caption focus-visible:ring-ring/50 min-w-0 rounded-sm outline-none focus-visible:ring-1"
        >
          <h3 className="truncate text-[13px] font-medium underline-offset-4 group-hover/caption:underline">
            {title}
          </h3>
        </Link>
        {platforms.map((platform) => (
          <PlatformBadge key={platform} platform={platform} />
        ))}
        <CardChecks title={title} demo={demo} card={card} checks={checks} />
        <CardMore
          title={title}
          build={builds[0]}
          fullHref={withState(`${FULL_PREVIEW_PATH}${example.name}`, stateKey)}
        />
      </div>
      <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">
        {description}
      </p>
    </div>
  );
}
