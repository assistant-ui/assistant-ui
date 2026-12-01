"use client";

import { useState } from "react";
import {
  ArrowUpIcon,
  CopyIcon,
  ChevronRightIcon,
  EllipsisIcon,
  PencilIcon,
  RotateCcwIcon,
} from "lucide-react";
import {
  codeScroll,
  codeSurface,
  collapsePanel,
  field,
  fieldInteractive,
  floating,
  ghostButton,
  inkButton,
  live,
  mono,
  siteMutedButton,
  siteOutlineButton,
  paper,
  pressable,
  ShimmerLabel,
  SwapLabel,
  SiteShortcutButton,
} from "@/components/pages/design/design-surfaces";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "@/lib/utils";

export type SurfaceKind =
  | "paper"
  | "floating"
  | "field"
  | "fieldInteractive"
  | "pressable"
  | "ghostButton"
  | "siteOutlineButton"
  | "siteMutedButton"
  | "inkButton"
  | "tooltipIconButton"
  | "iconSwap"
  | "swapLabel"
  | "collapsePanel"
  | "live"
  | "mono"
  | "shimmer"
  | "codeScroll";

const label = "h-8 gap-1.5 px-3.5 text-xs font-medium";

const base = "flex items-center justify-center rounded-full";

function ButtonPair({
  surface,
  icon,
  text,
}: {
  surface: string;
  icon: React.ReactNode;
  text: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={text}
        className={cn(base, surface, "size-8")}
      >
        {icon}
      </button>
      <button type="button" className={cn(base, surface, label)}>
        {text}
      </button>
    </div>
  );
}

function SwapSample() {
  const [running, setRunning] = useState(false);

  return (
    <button
      type="button"
      aria-pressed={running}
      onClick={() => setRunning((value) => !value)}
      className={cn(base, siteMutedButton, label)}
    >
      <SwapLabel active={running ? 1 : 0}>
        {[
          <span key="run">Run</span>,
          <ShimmerLabel key="running">Running</ShimmerLabel>,
        ]}
      </SwapLabel>
    </button>
  );
}

function CollapseSample() {
  return (
    <Collapsible className="w-44">
      <CollapsibleTrigger className="group text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs transition-colors">
        <ChevronRightIcon className="size-3.5 transition-transform group-data-[panel-open]:rotate-90 motion-reduce:transition-none" />
        Three steps
      </CollapsibleTrigger>
      <CollapsibleContent className={collapsePanel}>
        <ul className="flex flex-col gap-1 pt-2 pl-4.5 text-xs">
          <li>Read the file</li>
          <li>Search the docs</li>
          <li>Write the answer</li>
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function SurfaceSample({ kind }: { kind: SurfaceKind }) {
  switch (kind) {
    case "paper":
      return (
        <div className={cn(paper, "rounded-surface h-16 w-32")} aria-hidden />
      );
    case "floating":
      return (
        <div
          className={cn(floating, "rounded-surface w-32 p-1 text-xs")}
          aria-hidden
        >
          <div className="bg-foreground/[0.05] rounded-md px-2 py-1.5">
            Copy
          </div>
          <div className="px-2 py-1.5">Edit</div>
        </div>
      );
    case "field":
      return (
        <div className={cn(field, "rounded-md px-2.5 py-2")}>
          <span className={mono}>npx assistant-ui init</span>
        </div>
      );
    case "fieldInteractive":
      return (
        <button
          type="button"
          className={cn(fieldInteractive, "rounded-md px-2.5 py-2 text-xs")}
        >
          report.pdf
        </button>
      );
    case "pressable":
      return (
        <button type="button" className={cn(base, field, pressable, label)}>
          Press and hold
        </button>
      );
    case "ghostButton":
      return (
        <ButtonPair
          surface={ghostButton}
          icon={<EllipsisIcon className="size-4" />}
          text="More"
        />
      );
    case "siteOutlineButton":
      return (
        <ButtonPair
          surface={siteOutlineButton}
          icon={<PencilIcon className="size-3.5" />}
          text="Edit"
        />
      );
    case "siteMutedButton":
      return (
        <ButtonPair
          surface={siteMutedButton}
          icon={<RotateCcwIcon className="size-3.5" />}
          text="Retry"
        />
      );
    case "inkButton":
      return (
        <ButtonPair
          surface={inkButton}
          icon={<ArrowUpIcon className="size-4" />}
          text="Send"
        />
      );
    case "tooltipIconButton":
      return (
        <div className="flex items-center gap-2">
          <SiteShortcutButton tooltip="Copy">
            <CopyIcon className="size-3.5" />
          </SiteShortcutButton>
          <SiteShortcutButton tooltip="Copy" shortcut={["⌘", "C"]}>
            <CopyIcon className="size-3.5" />
          </SiteShortcutButton>
        </div>
      );
    case "iconSwap":
      return <CopyButton text="iconSwap" label="Copy" className="size-8" />;
    case "swapLabel":
      return <SwapSample />;
    case "collapsePanel":
      return <CollapseSample />;
    case "live":
      return <span className={cn(live, "text-sm")}>Streaming</span>;
    case "mono":
      return <span className={mono}>search_docs · 1.2s</span>;
    case "shimmer":
      return <ShimmerLabel className="text-sm">Thinking</ShimmerLabel>;
    case "codeScroll":
      return (
        <div
          className={cn(codeScroll, field, "w-44 rounded-md py-2")}
          tabIndex={0}
          role="region"
          aria-label="Scrollable code"
        >
          <pre className={cn(codeSurface, "px-2.5 font-mono text-[11px]")}>
            <code>
              {
                "const thread = useThread();\nreturn thread.messages.map((m) => m.id);"
              }
            </code>
          </pre>
        </div>
      );
  }
}

const SURFACE_NAMES: Record<SurfaceKind, string> = {
  paper: "paper",
  floating: "floating",
  field: "field",
  fieldInteractive: "fieldInteractive",
  pressable: "pressable",
  ghostButton: "ghostButton",
  siteOutlineButton: "siteOutlineButton · site",
  siteMutedButton: "siteMutedButton · site",
  inkButton: "inkButton",
  tooltipIconButton: "SiteShortcutButton · site",
  iconSwap: "iconSwap",
  swapLabel: "SwapLabel",
  collapsePanel: "collapsePanel",
  live: "live",
  mono: "mono",
  shimmer: "ShimmerLabel",
  codeScroll: "codeScroll",
};

export function SurfaceGroup({ kinds }: { kinds: SurfaceKind[] }) {
  return (
    <div className="flex w-full flex-wrap items-start justify-center gap-x-10 gap-y-8">
      {kinds.map((kind) => (
        <div key={kind} className="flex flex-col items-center gap-3">
          <div className="flex min-h-10 items-center">
            <SurfaceSample kind={kind} />
          </div>
          <span className="text-muted-foreground font-mono text-xs">
            {SURFACE_NAMES[kind]}
          </span>
        </div>
      ))}
    </div>
  );
}
